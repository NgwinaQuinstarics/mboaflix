"""
Mboaflix Recommendation Engine
================================
A pure-Python relevance scorer that ranks movies against a natural-language
user preference string.  It runs *before* the OpenAI call so we can pass
a pre-ranked shortlist to the LLM, reducing tokens and improving quality.

Scoring factors (all normalised 0-1, then weighted):
  - keyword_overlap  : fraction of query words found in title/description/genre
  - genre_bonus      : exact genre mention in query gets a boost
  - rating_score     : normalised IMDb-style rating (0–10 → 0–1)
  - language_bonus   : query mentions a specific language
  - recency_score    : newer films score slightly higher

The final score is a weighted sum.  Weights are hand-tuned for a Cameroonian
cinema catalog where title/description diversity is limited.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Sequence


# ---------------------------------------------------------------------------
# Weights
# ---------------------------------------------------------------------------

WEIGHTS = {
    "keyword_overlap": 0.40,
    "genre_bonus":     0.20,
    "rating_score":    0.20,
    "language_bonus":  0.10,
    "recency_score":   0.10,
}

# Reference year for recency normalisation
_CURRENT_YEAR = 2025
_MIN_YEAR = 1980  # oldest film in catalog


@dataclass
class ScoredMovie:
    movie: Dict[str, Any]
    score: float
    breakdown: Dict[str, float] = field(default_factory=dict)


def _tokenize(text: str) -> List[str]:
    """Lower-case, strip punctuation, split on whitespace."""
    return re.findall(r"[a-zàâäéèêëîïôùûüç]+", text.lower())


def _keyword_overlap(query_tokens: List[str], movie: Dict[str, Any]) -> float:
    """
    Fraction of unique query tokens that appear in the movie's
    title + description + genre + director.
    """
    if not query_tokens:
        return 0.0
    haystack = " ".join([
        movie.get("title") or "",
        movie.get("description") or "",
        movie.get("genre") or "",
        movie.get("director") or "",
    ]).lower()
    matches = sum(1 for tok in query_tokens if tok in haystack)
    return matches / len(query_tokens)


def _genre_bonus(query: str, movie: Dict[str, Any]) -> float:
    """1.0 if the movie's genre appears verbatim in the query, else 0.0."""
    genre = (movie.get("genre") or "").lower()
    return 1.0 if genre and genre in query.lower() else 0.0


def _rating_score(movie: Dict[str, Any]) -> float:
    """Normalise rating 0-10 → 0-1.  Missing rating → 0.5 (neutral)."""
    rating = movie.get("rating")
    if rating is None:
        return 0.5
    return max(0.0, min(1.0, float(rating) / 10.0))


def _language_bonus(query: str, movie: Dict[str, Any]) -> float:
    """1.0 if the movie's language is mentioned in the query, else 0.0."""
    lang = (movie.get("language") or "").lower()
    return 1.0 if lang and lang in query.lower() else 0.0


def _recency_score(movie: Dict[str, Any]) -> float:
    """Newer films score higher.  Linearly scaled between _MIN_YEAR and _CURRENT_YEAR."""
    year = movie.get("year")
    if not year:
        return 0.5
    span = _CURRENT_YEAR - _MIN_YEAR
    return max(0.0, min(1.0, (int(year) - _MIN_YEAR) / span))


def score_movie(query: str, movie: Dict[str, Any]) -> ScoredMovie:
    """Compute a composite relevance score for one movie against a query."""
    tokens = _tokenize(query)
    breakdown = {
        "keyword_overlap": _keyword_overlap(tokens, movie),
        "genre_bonus":     _genre_bonus(query, movie),
        "rating_score":    _rating_score(movie),
        "language_bonus":  _language_bonus(query, movie),
        "recency_score":   _recency_score(movie),
    }
    total = sum(WEIGHTS[k] * v for k, v in breakdown.items())
    return ScoredMovie(movie=movie, score=round(total, 4), breakdown=breakdown)


def rank_movies(
    query: str,
    movies: Sequence[Dict[str, Any]],
    top_n: int = 15,
    min_score: float = 0.05,
) -> List[ScoredMovie]:
    """
    Score and rank *movies* against *query*.

    Parameters
    ----------
    query   : user preference / mood string
    movies  : full catalog (list of dicts from row_to_movie)
    top_n   : maximum number of results to return
    min_score : discard results below this threshold

    Returns
    -------
    List of ScoredMovie, sorted descending by score.
    """
    scored = [score_movie(query, m) for m in movies]
    scored = [s for s in scored if s.score >= min_score]
    scored.sort(key=lambda s: s.score, reverse=True)
    return scored[:top_n]
