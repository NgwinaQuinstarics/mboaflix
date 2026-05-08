"""
Mboaflix API — /api/watchlist routes.

All watchlist operations require an authenticated Clerk user.
The user ID is extracted from the `x-clerk-user-id` request header.

Endpoints:
  GET    /api/watchlist          — fetch the current user's watchlist
  POST   /api/watchlist          — add a movie to the watchlist
  DELETE /api/watchlist/{id}     — remove a movie from the watchlist
"""
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import text
from sqlalchemy.orm import Session

from auth import require_auth
from database import get_db
from models import AddToWatchlistBody
from serializers import row_to_movie

router = APIRouter(prefix="/api/watchlist", tags=["Watchlist"])


def _build_watchlist_item(w, m=None) -> dict:
    return {
        "id": w.id,
        "userId": w.user_id,
        "movieId": w.movie_id,
        "addedAt": w.added_at.isoformat() if w.added_at else None,
        "movie": row_to_movie(m) if m is not None else None,
    }


# ---------------------------------------------------------------------------
# GET — fetch watchlist
# ---------------------------------------------------------------------------

@router.get("")
def get_watchlist(request: Request, db: Session = Depends(get_db)):
    """Return all watchlist entries for the authenticated user, with movie data."""
    user_id = require_auth(request)

    rows = db.execute(
        text("""
            SELECT
                w.id AS id, w.user_id, w.movie_id, w.added_at,
                m.id AS m_id, m.title, m.description, m.genre, m.year,
                m.duration, m.director, m.poster_url, m.backdrop_url,
                m.trailer_url, m.rating, m.featured, m.language,
                m.country, m.created_at
            FROM watchlist w
            JOIN movies m ON w.movie_id = m.id
            WHERE w.user_id = :user_id
            ORDER BY w.added_at
        """),
        {"user_id": user_id},
    ).fetchall()

    result = []
    for r in rows:
        # Build a synthetic movie row-like object for the serialiser
        class _MovieProxy:
            id = r.m_id
            title = r.title
            description = r.description
            genre = r.genre
            year = r.year
            duration = r.duration
            director = r.director
            poster_url = r.poster_url
            backdrop_url = r.backdrop_url
            trailer_url = r.trailer_url
            rating = r.rating
            featured = r.featured
            language = r.language
            country = r.country
            created_at = r.created_at

        result.append({
            "id": r.id,
            "userId": r.user_id,
            "movieId": r.movie_id,
            "addedAt": r.added_at.isoformat() if r.added_at else None,
            "movie": row_to_movie(_MovieProxy()),
        })

    return result


# ---------------------------------------------------------------------------
# POST — add to watchlist
# ---------------------------------------------------------------------------

@router.post("", status_code=201)
def add_to_watchlist(
    body: AddToWatchlistBody,
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Add a movie to the authenticated user's watchlist.
    Idempotent: if the movie is already in the watchlist the existing
    entry is returned (HTTP 201 still).
    """
    user_id = require_auth(request)

    existing = db.execute(
        text(
            "SELECT * FROM watchlist "
            "WHERE user_id = :user_id AND movie_id = :movie_id"
        ),
        {"user_id": user_id, "movie_id": body.movieId},
    ).fetchone()

    if existing:
        movie = db.execute(
            text("SELECT * FROM movies WHERE id = :id"),
            {"id": existing.movie_id},
        ).fetchone()
        return _build_watchlist_item(existing, movie)

    item = db.execute(
        text(
            "INSERT INTO watchlist (user_id, movie_id) "
            "VALUES (:user_id, :movie_id) RETURNING *"
        ),
        {"user_id": user_id, "movie_id": body.movieId},
    ).fetchone()
    db.commit()

    movie = db.execute(
        text("SELECT * FROM movies WHERE id = :id"), {"id": item.movie_id}
    ).fetchone()
    return _build_watchlist_item(item, movie)


# ---------------------------------------------------------------------------
# DELETE — remove from watchlist
# ---------------------------------------------------------------------------

@router.delete("/{movie_id}", status_code=204)
def remove_from_watchlist(
    movie_id: int,
    request: Request,
    db: Session = Depends(get_db),
):
    """Remove a movie from the authenticated user's watchlist."""
    user_id = require_auth(request)
    deleted = db.execute(
        text(
            "DELETE FROM watchlist "
            "WHERE user_id = :user_id AND movie_id = :movie_id "
            "RETURNING id"
        ),
        {"user_id": user_id, "movie_id": movie_id},
    ).fetchone()
    db.commit()
    if not deleted:
        raise HTTPException(status_code=404, detail="Watchlist item not found")
    return None
