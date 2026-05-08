"""
Mboaflix API — row-to-dict serialisers.

SQLAlchemy returns `Row` named-tuple objects.  These helpers convert them
into plain dicts that FastAPI can serialise to JSON.  Keeping serialisation
logic here means every route returns consistent field names.
"""
from typing import Any, Dict, Optional


def row_to_movie(row) -> Dict[str, Any]:
    """Convert a movies table row into a camelCase API dict."""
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


def row_to_watchlist_item(w_row, m_row=None) -> Dict[str, Any]:
    """
    Convert a watchlist + movie join row into a camelCase API dict.

    Parameters
    ----------
    w_row : Row
        Watchlist row (must have id, user_id, movie_id, added_at).
    m_row : Row | None
        Corresponding movie row.  Pass None to omit the nested movie object.
    """
    return {
        "id": w_row.id,
        "userId": w_row.user_id,
        "movieId": w_row.movie_id,
        "addedAt": w_row.added_at.isoformat() if w_row.added_at else None,
        "movie": row_to_movie(m_row) if m_row is not None else None,
    }


def compute_matched_fields(row, term: str) -> list:
    """
    Return a list of field names (title, director, language, description)
    that contain *term* (case-insensitive).
    """
    t = term.lower()
    fields = []
    if t in (row.title or "").lower():
        fields.append("title")
    if t in (row.director or "").lower():
        fields.append("director")
    if t in (row.language or "").lower():
        fields.append("language")
    if t in (row.description or "").lower():
        fields.append("description")
    return fields
