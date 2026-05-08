"""
Unit tests for recommender.py — pure-Python relevance scoring.

Run with:  python -m pytest tests/ -v
"""
import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from recommender import (
    _tokenize,
    _keyword_overlap,
    _genre_bonus,
    _rating_score,
    _language_bonus,
    _recency_score,
    score_movie,
    rank_movies,
)

# ---------------------------------------------------------------------------
# Sample catalog fixture
# ---------------------------------------------------------------------------

QUARTIER_MOZART = {
    "id": 1,
    "title": "Quartier Mozart",
    "description": "A playful spirit inhabits the body of a young girl in a Yaounde neighborhood.",
    "genre": "Comedy",
    "year": 1992,
    "director": "Jean-Pierre Bekolo",
    "rating": 7.8,
    "language": "French",
    "country": "Cameroon",
}

LES_SAIGNANTES = {
    "id": 2,
    "title": "Les Saignantes",
    "description": "Two beautiful women navigate a corrupt futuristic Cameroon.",
    "genre": "Science Fiction",
    "year": 2005,
    "director": "Jean-Pierre Bekolo",
    "rating": 7.5,
    "language": "French",
    "country": "Cameroon",
}

NOLLYWOOD_FILM = {
    "id": 3,
    "title": "Douala la Nuit",
    "description": "The city of Douala comes alive after midnight.",
    "genre": "Drama",
    "year": 2018,
    "director": "Narcisse Wandji",
    "rating": 6.9,
    "language": "French",
    "country": "Cameroon",
}

CATALOG = [QUARTIER_MOZART, LES_SAIGNANTES, NOLLYWOOD_FILM]


# ---------------------------------------------------------------------------
# _tokenize
# ---------------------------------------------------------------------------

class TestTokenize:
    def test_basic(self):
        assert _tokenize("Hello World") == ["hello", "world"]

    def test_strips_punctuation(self):
        assert _tokenize("sci-fi, drama!") == ["sci", "fi", "drama"]

    def test_empty(self):
        assert _tokenize("") == []

    def test_accented(self):
        tokens = _tokenize("cinéma camerounais")
        assert "camerounais" in tokens


# ---------------------------------------------------------------------------
# _keyword_overlap
# ---------------------------------------------------------------------------

class TestKeywordOverlap:
    def test_full_match(self):
        tokens = _tokenize("comedy yaounde spirit")
        score = _keyword_overlap(tokens, QUARTIER_MOZART)
        assert score > 0.5

    def test_no_match(self):
        tokens = _tokenize("horror vampire blood")
        score = _keyword_overlap(tokens, QUARTIER_MOZART)
        assert score == 0.0

    def test_empty_query(self):
        assert _keyword_overlap([], QUARTIER_MOZART) == 0.0


# ---------------------------------------------------------------------------
# _genre_bonus
# ---------------------------------------------------------------------------

class TestGenreBonus:
    def test_exact_genre(self):
        assert _genre_bonus("I want a comedy film", QUARTIER_MOZART) == 1.0

    def test_no_genre(self):
        assert _genre_bonus("action thriller", QUARTIER_MOZART) == 0.0

    def test_case_insensitive(self):
        assert _genre_bonus("COMEDY please", QUARTIER_MOZART) == 1.0


# ---------------------------------------------------------------------------
# _rating_score
# ---------------------------------------------------------------------------

class TestRatingScore:
    def test_high_rating(self):
        movie = {**QUARTIER_MOZART, "rating": 10.0}
        assert _rating_score(movie) == 1.0

    def test_zero_rating(self):
        movie = {**QUARTIER_MOZART, "rating": 0.0}
        assert _rating_score(movie) == 0.0

    def test_missing_rating(self):
        movie = {**QUARTIER_MOZART, "rating": None}
        assert _rating_score(movie) == 0.5

    def test_mid_rating(self):
        movie = {**QUARTIER_MOZART, "rating": 7.8}
        assert abs(_rating_score(movie) - 0.78) < 0.01


# ---------------------------------------------------------------------------
# _language_bonus
# ---------------------------------------------------------------------------

class TestLanguageBonus:
    def test_language_in_query(self):
        assert _language_bonus("I want a French film", QUARTIER_MOZART) == 1.0

    def test_language_not_in_query(self):
        assert _language_bonus("I want an action movie", QUARTIER_MOZART) == 0.0


# ---------------------------------------------------------------------------
# _recency_score
# ---------------------------------------------------------------------------

class TestRecencyScore:
    def test_recent_film(self):
        movie = {**QUARTIER_MOZART, "year": 2024}
        assert _recency_score(movie) > 0.9

    def test_old_film(self):
        movie = {**QUARTIER_MOZART, "year": 1980}
        assert _recency_score(movie) == 0.0

    def test_missing_year(self):
        movie = {**QUARTIER_MOZART, "year": None}
        assert _recency_score(movie) == 0.5


# ---------------------------------------------------------------------------
# score_movie
# ---------------------------------------------------------------------------

class TestScoreMovie:
    def test_returns_scored_movie(self):
        result = score_movie("comedy yaounde", QUARTIER_MOZART)
        assert result.score > 0
        assert result.movie["id"] == 1
        assert "keyword_overlap" in result.breakdown

    def test_score_bounded(self):
        result = score_movie("anything", QUARTIER_MOZART)
        assert 0.0 <= result.score <= 1.0


# ---------------------------------------------------------------------------
# rank_movies
# ---------------------------------------------------------------------------

class TestRankMovies:
    def test_comedy_query_ranks_comedy_first(self):
        results = rank_movies("I want a comedy", CATALOG)
        assert results[0].movie["id"] == QUARTIER_MOZART["id"]

    def test_sci_fi_query_ranks_scifi_first(self):
        results = rank_movies("science fiction futuristic", CATALOG)
        assert results[0].movie["id"] == LES_SAIGNANTES["id"]

    def test_empty_catalog(self):
        assert rank_movies("comedy", []) == []

    def test_top_n_respected(self):
        results = rank_movies("film", CATALOG, top_n=1)
        assert len(results) <= 1

    def test_min_score_filters(self):
        results = rank_movies("comedy", CATALOG, min_score=0.99)
        assert len(results) == 0

    def test_results_sorted_descending(self):
        results = rank_movies("comedy drama", CATALOG)
        scores = [r.score for r in results]
        assert scores == sorted(scores, reverse=True)
