"""
Mboaflix API — /api/directors routes.

Director Spotlight: groups the catalog by filmmaker so the UI can
render a horizontal "spotlight" row per director on the Browse page.

Endpoints:
  GET /api/directors                     — list all directors with stats
  GET /api/directors/{name}/movies       — all films by one director
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from database import get_db
from serializers import row_to_movie

router = APIRouter(prefix="/api/directors", tags=["Directors"])


# ---------------------------------------------------------------------------
# List all directors
# ---------------------------------------------------------------------------

@router.get("")
def list_directors(db: Session = Depends(get_db)):
    """
    Return every director in the catalog with aggregated stats:
      - filmCount  : number of films in the database
      - avgRating  : average rating across their films (null if none rated)
      - topRatedTitle : title of their highest-rated film
      - genres     : distinct genres they have worked in
      - languages  : distinct languages their films are in

    Results are sorted by filmCount descending so prolific directors
    appear first in the spotlight carousel.
    """
    rows = db.execute(
        text("""
            SELECT
                director,
                CAST(COUNT(*) AS INTEGER)                          AS film_count,
                ROUND(CAST(AVG(rating) AS NUMERIC), 2)             AS avg_rating,
                (
                    SELECT title FROM movies m2
                    WHERE m2.director = m.director
                    ORDER BY rating DESC NULLS LAST
                    LIMIT 1
                )                                                   AS top_rated_title,
                ARRAY_AGG(DISTINCT genre ORDER BY genre)            AS genres,
                ARRAY_AGG(DISTINCT language ORDER BY language)      AS languages
            FROM movies m
            GROUP BY director
            ORDER BY film_count DESC, director ASC
        """)
    ).fetchall()

    return [
        {
            "name": r.director,
            "filmCount": r.film_count,
            "avgRating": float(r.avg_rating) if r.avg_rating is not None else None,
            "topRatedTitle": r.top_rated_title,
            "genres": list(r.genres) if r.genres else [],
            "languages": list(r.languages) if r.languages else [],
        }
        for r in rows
    ]


# ---------------------------------------------------------------------------
# Films by a specific director
# ---------------------------------------------------------------------------

@router.get("/{director_name}/movies")
def get_director_movies(director_name: str, db: Session = Depends(get_db)):
    """
    Return all films by the given director, sorted by year (newest first).
    Director name matching is case-insensitive.
    """
    rows = db.execute(
        text(
            "SELECT * FROM movies "
            "WHERE LOWER(director) = LOWER(:name) "
            "ORDER BY year DESC, rating DESC NULLS LAST"
        ),
        {"name": director_name},
    ).fetchall()

    if not rows:
        raise HTTPException(
            status_code=404,
            detail=f"No films found for director '{director_name}'",
        )

    return {
        "director": director_name,
        "filmCount": len(rows),
        "movies": [row_to_movie(r) for r in rows],
    }
