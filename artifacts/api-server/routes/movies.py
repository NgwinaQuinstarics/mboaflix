"""
Mboaflix API — /api/movies routes.

Includes:
  GET  /api/movies/search      — fuzzy multi-field search with relevance ranking
  GET  /api/movies/featured    — featured films only
  GET  /api/movies/genres      — genre list with counts
  GET  /api/movies/stats       — catalog statistics
  GET  /api/movies             — filtered movie list
  POST /api/movies             — create a movie (admin)
  GET  /api/movies/{id}        — single movie detail

IMPORTANT: specific routes are registered BEFORE /{id} so FastAPI does not
match "featured", "genres", etc. as integer IDs.
"""
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text
from sqlalchemy.orm import Session

from config import SEARCH_MAX_RESULTS
from database import get_db
from models import MovieCreate
from serializers import compute_matched_fields, row_to_movie

router = APIRouter(prefix="/api/movies", tags=["Movies"])


# ---------------------------------------------------------------------------
# Fuzzy search  (must be first — before /{movie_id})
# ---------------------------------------------------------------------------

@router.get("/search")
def search_movies(
    q: str = Query(..., min_length=1, description="Search query"),
    limit: int = Query(20, ge=1, le=SEARCH_MAX_RESULTS),
    db: Session = Depends(get_db),
):
    """
    Multi-field fuzzy search across title, director, language, and description.

    Results are ranked by relevance:
      1 — exact title match
      2 — title starts with query
      3 — title contains query
      4 — director contains query
      5 — language contains query
      6 — description contains query

    Each result includes a ``matchedFields`` list so the UI can highlight
    which field(s) matched.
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
        movie = row_to_movie(r)
        movie["matchedFields"] = compute_matched_fields(r, term)
        results.append(movie)

    return {"query": term, "total": len(results), "results": results}


# ---------------------------------------------------------------------------
# Featured
# ---------------------------------------------------------------------------

@router.get("/featured")
def get_featured_movies(db: Session = Depends(get_db)):
    """Return all movies marked as featured, ordered by creation date."""
    rows = db.execute(
        text("SELECT * FROM movies WHERE featured = true ORDER BY created_at")
    ).fetchall()
    return [row_to_movie(r) for r in rows]


# ---------------------------------------------------------------------------
# Genres
# ---------------------------------------------------------------------------

@router.get("/genres")
def list_genres(db: Session = Depends(get_db)):
    """Return all genres with their film counts, sorted alphabetically."""
    rows = db.execute(
        text(
            "SELECT genre AS name, CAST(COUNT(*) AS INTEGER) AS count "
            "FROM movies GROUP BY genre ORDER BY genre"
        )
    ).fetchall()
    return [{"name": r.name, "count": r.count} for r in rows]


# ---------------------------------------------------------------------------
# Stats
# ---------------------------------------------------------------------------

@router.get("/stats")
def get_stats(db: Session = Depends(get_db)):
    """Aggregate statistics for the entire film catalog."""
    total = db.execute(
        text("SELECT CAST(COUNT(*) AS INTEGER) AS count FROM movies")
    ).fetchone()
    genres = db.execute(text("SELECT DISTINCT genre FROM movies")).fetchall()
    featured = db.execute(
        text("SELECT CAST(COUNT(*) AS INTEGER) AS count FROM movies WHERE featured = true")
    ).fetchone()
    languages = db.execute(text("SELECT DISTINCT language FROM movies")).fetchall()
    return {
        "totalMovies": total.count if total else 0,
        "totalGenres": len(genres),
        "featuredCount": featured.count if featured else 0,
        "languages": [r.language for r in languages],
    }


# ---------------------------------------------------------------------------
# List / filter
# ---------------------------------------------------------------------------

@router.get("")
def list_movies(
    genre: Optional[str] = Query(None, description="Filter by genre"),
    search: Optional[str] = Query(None, description="Title substring filter"),
    featured: Optional[bool] = Query(None, description="Filter by featured flag"),
    db: Session = Depends(get_db),
):
    """
    Return movies, optionally filtered by genre, featured flag, or a simple
    title substring.  For full-text multi-field search use /api/movies/search.
    """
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


# ---------------------------------------------------------------------------
# Create
# ---------------------------------------------------------------------------

@router.post("", status_code=201)
def create_movie(body: MovieCreate, db: Session = Depends(get_db)):
    """Insert a new movie into the catalog and return it."""
    row = db.execute(
        text("""
            INSERT INTO movies (
                title, description, genre, year, duration, director,
                poster_url, backdrop_url, trailer_url, rating, featured,
                language, country
            ) VALUES (
                :title, :description, :genre, :year, :duration, :director,
                :poster_url, :backdrop_url, :trailer_url, :rating, :featured,
                :language, :country
            )
            RETURNING *
        """),
        body.model_dump(),
    ).fetchone()
    db.commit()
    return row_to_movie(row)


# ---------------------------------------------------------------------------
# Detail  (must be LAST — catches any /{id})
# ---------------------------------------------------------------------------

@router.get("/{movie_id}")
def get_movie(movie_id: int, db: Session = Depends(get_db)):
    """Return a single movie by its ID."""
    row = db.execute(
        text("SELECT * FROM movies WHERE id = :id"), {"id": movie_id}
    ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail=f"Movie {movie_id} not found")
    return row_to_movie(row)
