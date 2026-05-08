import os
import json
import sys
from contextlib import asynccontextmanager
from typing import Optional, List

from fastapi import FastAPI, HTTPException, Depends, Query, Request
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker
from openai import OpenAI
from pydantic import BaseModel

DATABASE_URL = os.environ.get("DATABASE_URL", "")
OPENAI_API_KEY = os.environ.get("AI_INTEGRATIONS_OPENAI_API_KEY") or os.environ.get("OPENAI_API_KEY", "dummy-key")
OPENAI_BASE_URL = os.environ.get("AI_INTEGRATIONS_OPENAI_BASE_URL") or os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1")
PORT = int(os.environ.get("PORT", "8080"))

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

openai_client = OpenAI(api_key=OPENAI_API_KEY, base_url=OPENAI_BASE_URL)


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield


app = FastAPI(title="Mboaflix Python API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_clerk_user_id(request: Request) -> Optional[str]:
    return request.headers.get("x-clerk-user-id")


def require_auth(request: Request) -> str:
    user_id = get_clerk_user_id(request)
    if not user_id:
        raise HTTPException(status_code=401, detail="Unauthorized")
    return user_id


# ---------------------------------------------------------------------------
# Pydantic models
# ---------------------------------------------------------------------------

class MovieCreate(BaseModel):
    title: str
    description: str
    genre: str
    year: int
    duration: int
    director: str
    poster_url: Optional[str] = None
    backdrop_url: Optional[str] = None
    trailer_url: Optional[str] = None
    rating: Optional[float] = None
    featured: bool = False
    language: str = "French"
    country: str = "Cameroon"


class AddToWatchlistBody(BaseModel):
    movieId: int


class RecommendationRequest(BaseModel):
    prompt: str
    watchlistMovieIds: Optional[List[int]] = None


class ConversationCreate(BaseModel):
    title: str


class MessageSend(BaseModel):
    content: str


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def row_to_movie(row) -> dict:
    return {
        "id": row.id,
        "title": row.title,
        "description": row.description,
        "genre": row.genre,
        "year": row.year,
        "duration": row.duration,
        "director": row.director,
        "posterUrl": row.poster_url,
        "backdropUrl": row.backdrop_url,
        "trailerUrl": getattr(row, "trailer_url", None),
        "rating": row.rating,
        "featured": row.featured,
        "language": row.language,
        "country": row.country,
        "createdAt": row.created_at.isoformat() if row.created_at else None,
    }


# ---------------------------------------------------------------------------
# Health
# ---------------------------------------------------------------------------

@app.get("/api/healthz")
def healthz():
    return {"status": "ok", "server": "Python FastAPI", "platform": "Mboaflix"}


# ---------------------------------------------------------------------------
# Movies — IMPORTANT: specific routes before /{id}
# ---------------------------------------------------------------------------

@app.get("/api/movies/search")
def search_movies(
    q: str = Query(..., min_length=1, description="Search query"),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    """
    Full-text fuzzy search across title, director, description, and language.
    Results are ranked by relevance:
      1. Exact title match
      2. Title starts with query
      3. Title contains query
      4. Director contains query
      5. Language contains query
      6. Description contains query
    Each result includes a `matchedFields` list so the UI can highlight which
    fields matched.
    """
    term = q.strip()
    like = f"%{term}%"
    starts = f"{term}%"

    rows = db.execute(
        text("""
            SELECT *,
                CASE
                    WHEN LOWER(title) = LOWER(:term)          THEN 1
                    WHEN LOWER(title) LIKE LOWER(:starts)     THEN 2
                    WHEN LOWER(title) LIKE LOWER(:like)       THEN 3
                    WHEN LOWER(director) LIKE LOWER(:like)    THEN 4
                    WHEN LOWER(language) LIKE LOWER(:like)    THEN 5
                    WHEN LOWER(description) LIKE LOWER(:like) THEN 6
                    ELSE 7
                END AS relevance_rank
            FROM movies
            WHERE
                LOWER(title)       LIKE LOWER(:like)
                OR LOWER(director) LIKE LOWER(:like)
                OR LOWER(language) LIKE LOWER(:like)
                OR LOWER(description) LIKE LOWER(:like)
            ORDER BY relevance_rank, rating DESC NULLS LAST
            LIMIT :limit
        """),
        {"term": term, "like": like, "starts": starts, "limit": limit},
    ).fetchall()

    results = []
    for r in rows:
        matched_fields = []
        t = term.lower()
        if t in (r.title or "").lower():
            matched_fields.append("title")
        if t in (r.director or "").lower():
            matched_fields.append("director")
        if t in (r.language or "").lower():
            matched_fields.append("language")
        if t in (r.description or "").lower():
            matched_fields.append("description")

        movie = row_to_movie(r)
        movie["matchedFields"] = matched_fields
        results.append(movie)

    return {
        "query": term,
        "total": len(results),
        "results": results,
    }


@app.get("/api/movies/featured")
def get_featured_movies(db: Session = Depends(get_db)):
    rows = db.execute(
        text("SELECT * FROM movies WHERE featured = true ORDER BY created_at")
    ).fetchall()
    return [row_to_movie(r) for r in rows]


@app.get("/api/movies/genres")
def list_genres(db: Session = Depends(get_db)):
    rows = db.execute(
        text("SELECT genre AS name, CAST(COUNT(*) AS INTEGER) AS count FROM movies GROUP BY genre ORDER BY genre")
    ).fetchall()
    return [{"name": r.name, "count": r.count} for r in rows]


@app.get("/api/movies/stats")
def get_stats(db: Session = Depends(get_db)):
    total = db.execute(text("SELECT CAST(COUNT(*) AS INTEGER) AS count FROM movies")).fetchone()
    genres = db.execute(text("SELECT DISTINCT genre FROM movies")).fetchall()
    featured = db.execute(text("SELECT CAST(COUNT(*) AS INTEGER) AS count FROM movies WHERE featured = true")).fetchone()
    languages = db.execute(text("SELECT DISTINCT language FROM movies")).fetchall()
    return {
        "totalMovies": total.count if total else 0,
        "totalGenres": len(genres),
        "featuredCount": featured.count if featured else 0,
        "languages": [r.language for r in languages],
    }


@app.get("/api/movies")
def list_movies(
    genre: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    featured: Optional[bool] = Query(None),
    db: Session = Depends(get_db),
):
    conditions = ["1=1"]
    params: dict = {}
    if genre:
        conditions.append("genre = :genre")
        params["genre"] = genre
    if search:
        conditions.append("title ILIKE :search")
        params["search"] = f"%{search}%"
    if featured is not None:
        conditions.append("featured = :featured")
        params["featured"] = featured

    where = " AND ".join(conditions)
    rows = db.execute(
        text(f"SELECT * FROM movies WHERE {where} ORDER BY created_at"),
        params,
    ).fetchall()
    return [row_to_movie(r) for r in rows]


@app.post("/api/movies", status_code=201)
def create_movie(body: MovieCreate, db: Session = Depends(get_db)):
    row = db.execute(
        text("""
            INSERT INTO movies (title, description, genre, year, duration, director,
                poster_url, backdrop_url, trailer_url, rating, featured, language, country)
            VALUES (:title, :description, :genre, :year, :duration, :director,
                :poster_url, :backdrop_url, :trailer_url, :rating, :featured, :language, :country)
            RETURNING *
        """),
        body.model_dump(),
    ).fetchone()
    db.commit()
    return row_to_movie(row)


@app.get("/api/movies/{movie_id}")
def get_movie(movie_id: int, db: Session = Depends(get_db)):
    row = db.execute(
        text("SELECT * FROM movies WHERE id = :id"), {"id": movie_id}
    ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Movie not found")
    return row_to_movie(row)


# ---------------------------------------------------------------------------
# Watchlist
# ---------------------------------------------------------------------------

@app.get("/api/watchlist")
def get_watchlist(request: Request, db: Session = Depends(get_db)):
    user_id = require_auth(request)
    rows = db.execute(
        text("""
            SELECT
                w.id AS w_id, w.user_id, w.movie_id, w.added_at,
                m.id AS m_id, m.title, m.description, m.genre, m.year, m.duration,
                m.director, m.poster_url, m.backdrop_url, m.trailer_url,
                m.rating, m.featured, m.language, m.country, m.created_at
            FROM watchlist w
            JOIN movies m ON w.movie_id = m.id
            WHERE w.user_id = :user_id
            ORDER BY w.added_at
        """),
        {"user_id": user_id},
    ).fetchall()

    result = []
    for r in rows:
        result.append({
            "id": r.w_id,
            "userId": r.user_id,
            "movieId": r.movie_id,
            "addedAt": r.added_at.isoformat() if r.added_at else None,
            "movie": {
                "id": r.m_id,
                "title": r.title,
                "description": r.description,
                "genre": r.genre,
                "year": r.year,
                "duration": r.duration,
                "director": r.director,
                "posterUrl": r.poster_url,
                "backdropUrl": r.backdrop_url,
                "trailerUrl": r.trailer_url,
                "rating": r.rating,
                "featured": r.featured,
                "language": r.language,
                "country": r.country,
                "createdAt": r.created_at.isoformat() if r.created_at else None,
            }
        })
    return result


@app.post("/api/watchlist", status_code=201)
def add_to_watchlist(body: AddToWatchlistBody, request: Request, db: Session = Depends(get_db)):
    user_id = require_auth(request)

    existing = db.execute(
        text("SELECT * FROM watchlist WHERE user_id = :user_id AND movie_id = :movie_id"),
        {"user_id": user_id, "movie_id": body.movieId},
    ).fetchone()

    if existing:
        movie = db.execute(
            text("SELECT * FROM movies WHERE id = :id"), {"id": existing.movie_id}
        ).fetchone()
        return {
            "id": existing.id,
            "userId": existing.user_id,
            "movieId": existing.movie_id,
            "addedAt": existing.added_at.isoformat() if existing.added_at else None,
            "movie": row_to_movie(movie) if movie else None,
        }

    item = db.execute(
        text("INSERT INTO watchlist (user_id, movie_id) VALUES (:user_id, :movie_id) RETURNING *"),
        {"user_id": user_id, "movie_id": body.movieId},
    ).fetchone()
    db.commit()

    movie = db.execute(
        text("SELECT * FROM movies WHERE id = :id"), {"id": item.movie_id}
    ).fetchone()
    return {
        "id": item.id,
        "userId": item.user_id,
        "movieId": item.movie_id,
        "addedAt": item.added_at.isoformat() if item.added_at else None,
        "movie": row_to_movie(movie) if movie else None,
    }


@app.delete("/api/watchlist/{movie_id}", status_code=204)
def remove_from_watchlist(movie_id: int, request: Request, db: Session = Depends(get_db)):
    user_id = require_auth(request)
    deleted = db.execute(
        text("DELETE FROM watchlist WHERE user_id = :user_id AND movie_id = :movie_id RETURNING id"),
        {"user_id": user_id, "movie_id": movie_id},
    ).fetchone()
    db.commit()
    if not deleted:
        raise HTTPException(status_code=404, detail="Watchlist item not found")
    return None


# ---------------------------------------------------------------------------
# AI Recommendations
# ---------------------------------------------------------------------------

@app.post("/api/recommendations")
def get_recommendations(body: RecommendationRequest, request: Request, db: Session = Depends(get_db)):
    require_auth(request)

    movies = db.execute(text("SELECT * FROM movies ORDER BY created_at")).fetchall()

    movie_list = "\n".join(
        f'ID:{m.id} | "{m.title}" ({m.year}) | Genre: {m.genre} | Director: {m.director} | '
        f'Rating: {m.rating if m.rating else "N/A"} | Language: {m.language}'
        for m in movies
    )

    watchlist_ctx = ""
    if body.watchlistMovieIds:
        watchlist_ctx = f"\nUser's watchlist movie IDs: {', '.join(str(i) for i in body.watchlistMovieIds)}"

    system_prompt = (
        "You are Mboaflix's AI recommendation engine, specialized in Cameroonian cinema.\n"
        "Given a user's mood/preference and a catalog of available movies, recommend 3-5 movies that best match.\n"
        'Return ONLY valid JSON in this exact format:\n'
        '{\n'
        '  "recommendations": [\n'
        '    { "movieId": <number>, "reason": "<1-2 sentence reason why this matches the user\'s request>" }\n'
        '  ],\n'
        '  "reasoning": "<brief overall explanation of your recommendation strategy>"\n'
        '}\n'
        "Only recommend movies from the provided catalog. Use movie IDs exactly as listed."
    )

    user_message = (
        f'User preference: "{body.prompt}"{watchlist_ctx}\n\n'
        f"Available movies:\n{movie_list}\n\n"
        "Recommend 3-5 movies from this catalog that best match the user's preference."
    )

    response = openai_client.chat.completions.create(
        model="gpt-4o-mini",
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

    if movie_ids:
        placeholders = ", ".join(str(i) for i in movie_ids)
        movie_rows = db.execute(
            text(f"SELECT * FROM movies WHERE id IN ({placeholders})")
        ).fetchall()
    else:
        movie_rows = []

    movie_map = {m.id: m for m in movie_rows}

    recommendations = [
        {
            "movieId": r["movieId"],
            "movie": row_to_movie(movie_map[r["movieId"]]),
            "reason": r.get("reason", ""),
        }
        for r in recs
        if r.get("movieId") in movie_map
    ]

    return {
        "recommendations": recommendations,
        "reasoning": parsed.get("reasoning", ""),
    }


# ---------------------------------------------------------------------------
# OpenAI Conversations
# ---------------------------------------------------------------------------

@app.get("/api/openai/conversations")
def list_conversations(request: Request, db: Session = Depends(get_db)):
    require_auth(request)
    rows = db.execute(text("SELECT * FROM conversations ORDER BY created_at")).fetchall()
    return [{"id": r.id, "title": r.title, "createdAt": r.created_at.isoformat()} for r in rows]


@app.post("/api/openai/conversations", status_code=201)
def create_conversation(body: ConversationCreate, request: Request, db: Session = Depends(get_db)):
    require_auth(request)
    row = db.execute(
        text("INSERT INTO conversations (title) VALUES (:title) RETURNING *"),
        {"title": body.title},
    ).fetchone()
    db.commit()
    return {"id": row.id, "title": row.title, "createdAt": row.created_at.isoformat()}


@app.get("/api/openai/conversations/{conv_id}")
def get_conversation(conv_id: int, request: Request, db: Session = Depends(get_db)):
    require_auth(request)
    conv = db.execute(text("SELECT * FROM conversations WHERE id = :id"), {"id": conv_id}).fetchone()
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
            {"id": m.id, "role": m.role, "content": m.content, "createdAt": m.created_at.isoformat()}
            for m in msgs
        ],
    }


@app.delete("/api/openai/conversations/{conv_id}", status_code=204)
def delete_conversation(conv_id: int, request: Request, db: Session = Depends(get_db)):
    require_auth(request)
    deleted = db.execute(
        text("DELETE FROM conversations WHERE id = :id RETURNING id"), {"id": conv_id}
    ).fetchone()
    db.commit()
    if not deleted:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return None


@app.get("/api/openai/conversations/{conv_id}/messages")
def list_messages(conv_id: int, request: Request, db: Session = Depends(get_db)):
    require_auth(request)
    msgs = db.execute(
        text("SELECT * FROM messages WHERE conversation_id = :id ORDER BY created_at"),
        {"id": conv_id},
    ).fetchall()
    return [
        {"id": m.id, "role": m.role, "content": m.content, "createdAt": m.created_at.isoformat()}
        for m in msgs
    ]


@app.post("/api/openai/conversations/{conv_id}/messages")
def send_message(conv_id: int, body: MessageSend, request: Request, db: Session = Depends(get_db)):
    require_auth(request)

    conv = db.execute(text("SELECT * FROM conversations WHERE id = :id"), {"id": conv_id}).fetchone()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")

    db.execute(
        text("INSERT INTO messages (conversation_id, role, content) VALUES (:conv_id, 'user', :content)"),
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
            model="gpt-4o-mini",
            messages=[
                {
                    "role": "system",
                    "content": (
                        "You are a helpful assistant for Mboaflix, a streaming platform for Cameroonian movies. "
                        "Help users discover movies, answer questions about Cameroonian cinema, and provide recommendations."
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
                text("INSERT INTO messages (conversation_id, role, content) VALUES (:conv_id, 'assistant', :content)"),
                {"conv_id": conv_id, "content": full_content},
            )
            save_db.commit()
        finally:
            save_db.close()

        yield f"data: {json.dumps({'done': True})}\n\n"

    return StreamingResponse(stream_response(), media_type="text/event-stream")


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    import uvicorn
    print(f"Starting Mboaflix Python API on port {PORT}", flush=True)
    uvicorn.run("main:app", host="0.0.0.0", port=PORT, reload=False)
