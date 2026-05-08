"""
Unit tests for serializers.py — row-to-dict helpers.

Run with:  python -m pytest tests/ -v
"""
import sys
import os
from datetime import datetime

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from serializers import row_to_movie, compute_matched_fields


# ---------------------------------------------------------------------------
# Minimal fake Row object (mimics SQLAlchemy named-tuple rows)
# ---------------------------------------------------------------------------

class FakeRow:
    def __init__(self, **kwargs):
        for k, v in kwargs.items():
            setattr(self, k, v)


def make_movie_row(**overrides):
    defaults = dict(
        id=1,
        title="Quartier Mozart",
        description="A young girl's spirit inhabits a Yaounde neighborhood.",
        genre="Comedy",
        year=1992,
        duration=80,
        director="Jean-Pierre Bekolo",
        poster_url="https://example.com/poster.jpg",
        backdrop_url=None,
        trailer_url=None,
        rating=7.8,
        featured=True,
        language="French",
        country="Cameroon",
        created_at=datetime(2024, 1, 1, 12, 0, 0),
    )
    defaults.update(overrides)
    return FakeRow(**defaults)


# ---------------------------------------------------------------------------
# row_to_movie
# ---------------------------------------------------------------------------

class TestRowToMovie:
    def test_basic_conversion(self):
        row = make_movie_row()
        result = row_to_movie(row)
        assert result["id"] == 1
        assert result["title"] == "Quartier Mozart"
        assert result["genre"] == "Comedy"

    def test_camel_case_fields(self):
        row = make_movie_row()
        result = row_to_movie(row)
        assert "posterUrl" in result
        assert "backdropUrl" in result
        assert "trailerUrl" in result
        assert "createdAt" in result
        # snake_case should NOT be present
        assert "poster_url" not in result
        assert "created_at" not in result

    def test_created_at_iso(self):
        row = make_movie_row(created_at=datetime(2024, 6, 15, 8, 30, 0))
        result = row_to_movie(row)
        assert result["createdAt"] == "2024-06-15T08:30:00"

    def test_null_created_at(self):
        row = make_movie_row(created_at=None)
        result = row_to_movie(row)
        assert result["createdAt"] is None

    def test_missing_trailer_url(self):
        row = make_movie_row()
        # getattr fallback for trailer_url
        result = row_to_movie(row)
        assert result["trailerUrl"] is None


# ---------------------------------------------------------------------------
# compute_matched_fields
# ---------------------------------------------------------------------------

class TestComputeMatchedFields:
    def test_title_match(self):
        row = make_movie_row(title="Quartier Mozart")
        fields = compute_matched_fields(row, "Mozart")
        assert "title" in fields

    def test_director_match(self):
        row = make_movie_row(director="Jean-Pierre Bekolo")
        fields = compute_matched_fields(row, "Bekolo")
        assert "director" in fields

    def test_language_match(self):
        row = make_movie_row(language="French")
        fields = compute_matched_fields(row, "French")
        assert "language" in fields

    def test_description_match(self):
        row = make_movie_row(description="A young girl in Yaounde")
        fields = compute_matched_fields(row, "Yaounde")
        assert "description" in fields

    def test_no_match(self):
        row = make_movie_row(title="Quartier Mozart", director="Bekolo",
                             language="French", description="Comedy film")
        fields = compute_matched_fields(row, "zzznomatch")
        assert fields == []

    def test_case_insensitive(self):
        row = make_movie_row(title="Les Saignantes")
        fields = compute_matched_fields(row, "SAIGNANTES")
        assert "title" in fields

    def test_multiple_fields(self):
        row = make_movie_row(
            title="Douala film",
            description="Set in Douala, the economic capital"
        )
        fields = compute_matched_fields(row, "Douala")
        assert "title" in fields
        assert "description" in fields
