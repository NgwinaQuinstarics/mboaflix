"""
Mboaflix API — AI routes (recommendations + conversations).

Uses the Replit-managed OpenAI proxy (AI_INTEGRATIONS_OPENAI_* env vars).
The recommendation endpoint combines our Python-native relevance scorer
(recommender.py) with an OpenAI LLM call for human-readable reasoning.

Endpoints:
  POST /api/recommendations
  GET  /api/openai/conversations
  POST /api/openai/conversations
  GET  /api/openai/conversations/{id}
  DELETE /api/openai/conversations/{id}
  GET  /api/openai/conversations/{id}/messages
  POST /api/openai/conversations/{id}/messages
"""
import json

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from openai import OpenAI
from sqlalchemy import text
from sqlalchemy.orm import Session

from auth import require_auth
from config import AI_MODEL, OPENAI_API_KEY, OPENAI_BASE_URL
from database import SessionLocal, get_db
from models import (
    ConversationCreate,
    MessageSend,
    RecommendationRequest,
)
from recommender import rank_movies
from serializers import row_to_movie

router = APIRouter(tags=["AI"])

openai_client = OpenAI(api_key=OPENAI_API_KEY, base_url=OPENAI_BASE_URL)


# ---------------------------------------------------------------------------
# Recommendations
# ---------------------------------------------------------------------------

@router.post("/api/recommendations")
def get_recommendations(
    body: RecommendationRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """
    AI-powered movie recommendations.

    Flow:
      1. Python recommender pre-scores all catalog movies against the prompt.
      2. Top 15 candidates are passed to GPT for final ranking + reasoning.
      3. GPT returns 3-5 picks with explanations; we enrich with DB data.
    """
    require_auth(request)

    all_movies = db.execute(
        text("SELECT * FROM movies ORDER BY created_at")
    ).fetchall()
    catalog = [row_to_movie(m) for m in all_movies]

    # Python-native pre-ranking to shrink the LLM context
    pre_ranked = rank_movies(body.prompt, catalog, top_n=15)
    shortlist = pre_ranked if pre_ranked else [
        type("SM", (), {"movie": m, "score": 0.0})() for m in catalog[:15]
    ]

    shortlist_lines = "\n".join(
        f'ID:{s.movie["id"]} | "{s.movie["title"]}" ({s.movie["year"]}) | '
        f'Genre: {s.movie["genre"]} | Director: {s.movie["director"]} | '
        f'Rating: {s.movie["rating"] or "N/A"} | Language: {s.movie["language"]} | '
        f'Relevance score: {s.score:.2f}'
        for s in shortlist
    )

    watchlist_ctx = ""
    if body.watchlistMovieIds:
        watchlist_ctx = (
            f"\nUser already has these in their watchlist (avoid repeating): "
            f"{', '.join(str(i) for i in body.watchlistMovieIds)}"
        )

    system_prompt = (
        "You are Mboaflix's AI recommendation engine, specialized in Cameroonian cinema.\n"
        "You receive a shortlist of pre-ranked candidate films and the user's preference.\n"
        "Choose 3-5 of the BEST matches and return ONLY valid JSON:\n"
        '{\n'
        '  "recommendations": [\n'
        '    { "movieId": <number>, "reason": "<1-2 sentence reason>" }\n'
        '  ],\n'
        '  "reasoning": "<brief overall strategy explanation>"\n'
        '}\n'
        "Only use movie IDs from the provided shortlist. Never invent new movies."
    )

    user_message = (
        f'User preference: "{body.prompt}"{watchlist_ctx}\n\n'
        f"Pre-ranked candidate films:\n{shortlist_lines}\n\n"
        "Pick 3-5 films that best match the preference."
    )

    response = openai_client.chat.completions.create(
        model=AI_MODEL,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message},
        ],
        response_format={"type": "json_object"},
    )

    content = response.choices[0].message.content or "{}"
    try:
        parsed = json.loads(content)
    except json.JSONDecodeError:
        raise HTTPException(status_code=500, detail="Failed to parse AI response")

    recs = parsed.get("recommendations", [])
    movie_ids = [r["movieId"] for r in recs if "movieId" in r]

    movie_map: dict = {}
    if movie_ids:
        placeholders = ", ".join(str(i) for i in movie_ids)
        movie_rows = db.execute(
            text(f"SELECT * FROM movies WHERE id IN ({placeholders})")
        ).fetchall()
        movie_map = {m.id: m for m in movie_rows}

    # Build score lookup for enrichment
    score_map = {s.movie["id"]: s.score for s in shortlist}

    recommendations = [
        {
            "movieId": r["movieId"],
            "movie": row_to_movie(movie_map[r["movieId"]]),
            "reason": r.get("reason", ""),
            "relevanceScore": score_map.get(r["movieId"]),
        }
        for r in recs
        if r.get("movieId") in movie_map
    ]

    return {
        "recommendations": recommendations,
        "reasoning": parsed.get("reasoning", ""),
    }


# ---------------------------------------------------------------------------
# Conversations — list / create
# ---------------------------------------------------------------------------

@router.get("/api/openai/conversations")
def list_conversations(request: Request, db: Session = Depends(get_db)):
    """List all chat conversations (not user-scoped in this implementation)."""
    require_auth(request)
    rows = db.execute(
        text("SELECT * FROM conversations ORDER BY created_at")
    ).fetchall()
    return [
        {"id": r.id, "title": r.title, "createdAt": r.created_at.isoformat()}
        for r in rows
    ]


@router.post("/api/openai/conversations", status_code=201)
def create_conversation(
    body: ConversationCreate,
    request: Request,
    db: Session = Depends(get_db),
):
    """Create a new chat conversation."""
    require_auth(request)
    row = db.execute(
        text("INSERT INTO conversations (title) VALUES (:title) RETURNING *"),
        {"title": body.title},
    ).fetchone()
    db.commit()
    return {"id": row.id, "title": row.title, "createdAt": row.created_at.isoformat()}


# ---------------------------------------------------------------------------
# Conversations — single / delete
# ---------------------------------------------------------------------------

@router.get("/api/openai/conversations/{conv_id}")
def get_conversation(conv_id: int, request: Request, db: Session = Depends(get_db)):
    """Return a conversation with all its messages."""
    require_auth(request)
    conv = db.execute(
        text("SELECT * FROM conversations WHERE id = :id"), {"id": conv_id}
    ).fetchone()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    msgs = db.execute(
        text("SELECT * FROM messages WHERE conversation_id = :id ORDER BY created_at"),
        {"id": conv_id},
    ).fetchall()
    return {
        "id": conv.id,
        "title": conv.title,
        "createdAt": conv.created_at.isoformat(),
        "messages": [
            {
                "id": m.id,
                "role": m.role,
                "content": m.content,
                "createdAt": m.created_at.isoformat(),
            }
            for m in msgs
        ],
    }


@router.delete("/api/openai/conversations/{conv_id}", status_code=204)
def delete_conversation(conv_id: int, request: Request, db: Session = Depends(get_db)):
    """Delete a conversation and all its messages."""
    require_auth(request)
    deleted = db.execute(
        text("DELETE FROM conversations WHERE id = :id RETURNING id"), {"id": conv_id}
    ).fetchone()
    db.commit()
    if not deleted:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return None


# ---------------------------------------------------------------------------
# Messages
# ---------------------------------------------------------------------------

@router.get("/api/openai/conversations/{conv_id}/messages")
def list_messages(conv_id: int, request: Request, db: Session = Depends(get_db)):
    """Return all messages in a conversation."""
    require_auth(request)
    msgs = db.execute(
        text("SELECT * FROM messages WHERE conversation_id = :id ORDER BY created_at"),
        {"id": conv_id},
    ).fetchall()
    return [
        {
            "id": m.id,
            "role": m.role,
            "content": m.content,
            "createdAt": m.created_at.isoformat(),
        }
        for m in msgs
    ]


@router.post("/api/openai/conversations/{conv_id}/messages")
def send_message(
    conv_id: int,
    body: MessageSend,
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Send a user message and stream the assistant's response via SSE.

    The assistant is primed to act as a Cameroonian cinema expert.
    """
    require_auth(request)

    conv = db.execute(
        text("SELECT * FROM conversations WHERE id = :id"), {"id": conv_id}
    ).fetchone()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")

    db.execute(
        text(
            "INSERT INTO messages (conversation_id, role, content) "
            "VALUES (:conv_id, 'user', :content)"
        ),
        {"conv_id": conv_id, "content": body.content},
    )
    db.commit()

    history = db.execute(
        text("SELECT * FROM messages WHERE conversation_id = :id ORDER BY created_at"),
        {"id": conv_id},
    ).fetchall()
    chat_messages = [{"role": m.role, "content": m.content} for m in history]

    def stream_response():
        full_content = ""
        stream = openai_client.chat.completions.create(
            model=AI_MODEL,
            messages=[
                {
                    "role": "system",
                    "content": (
                        "You are a knowledgeable and enthusiastic assistant for Mboaflix, "
                        "a streaming platform dedicated to Cameroonian cinema. "
                        "Help users discover films, share insights about Cameroonian culture "
                        "and filmmakers, and provide personalised recommendations. "
                        "Be warm, culturally respectful, and concise."
                    ),
                },
                *chat_messages,
            ],
            stream=True,
        )
        for chunk in stream:
            text_chunk = chunk.choices[0].delta.content or ""
            if text_chunk:
                full_content += text_chunk
                yield f"data: {json.dumps({'content': text_chunk})}\n\n"

        save_db = SessionLocal()
        try:
            save_db.execute(
                text(
                    "INSERT INTO messages (conversation_id, role, content) "
                    "VALUES (:conv_id, 'assistant', :content)"
                ),
                {"conv_id": conv_id, "content": full_content},
            )
            save_db.commit()
        finally:
            save_db.close()

        yield f"data: {json.dumps({'done': True})}\n\n"

    return StreamingResponse(stream_response(), media_type="text/event-stream")
