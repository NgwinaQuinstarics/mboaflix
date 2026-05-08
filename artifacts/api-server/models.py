"""
Mboaflix API — Pydantic request / response models.

Keeping all models in one file makes it easy to audit the API surface
and ensures consistent field naming across routes.
"""
from typing import List, Optional

from pydantic import BaseModel, Field


# ---------------------------------------------------------------------------
# Movies
# ---------------------------------------------------------------------------

class MovieCreate(BaseModel):
    title: str
    description: str
    genre: str
    year: int = Field(..., ge=1900, le=2100)
    duration: int = Field(..., ge=1, description="Runtime in minutes")
    director: str
    poster_url: Optional[str] = None
    backdrop_url: Optional[str] = None
    trailer_url: Optional[str] = None
    rating: Optional[float] = Field(None, ge=0.0, le=10.0)
    featured: bool = False
    language: str = "French"
    country: str = "Cameroon"


class MovieOut(BaseModel):
    id: int
    title: str
    description: Optional[str]
    genre: str
    year: int
    duration: Optional[int]
    director: str
    posterUrl: Optional[str]
    backdropUrl: Optional[str]
    trailerUrl: Optional[str]
    rating: Optional[float]
    featured: bool
    language: str
    country: str
    createdAt: Optional[str]


# ---------------------------------------------------------------------------
# Search
# ---------------------------------------------------------------------------

class SearchResultItem(MovieOut):
    matchedFields: List[str]


class SearchResponse(BaseModel):
    query: str
    total: int
    results: List[SearchResultItem]


# ---------------------------------------------------------------------------
# Directors
# ---------------------------------------------------------------------------

class DirectorOut(BaseModel):
    name: str
    filmCount: int
    avgRating: Optional[float]
    topRatedTitle: Optional[str]
    genres: List[str]
    languages: List[str]


# ---------------------------------------------------------------------------
# Watchlist
# ---------------------------------------------------------------------------

class AddToWatchlistBody(BaseModel):
    movieId: int


class WatchlistItemOut(BaseModel):
    id: int
    userId: str
    movieId: int
    addedAt: Optional[str]
    movie: Optional[MovieOut]


# ---------------------------------------------------------------------------
# AI Recommendations
# ---------------------------------------------------------------------------

class RecommendationRequest(BaseModel):
    prompt: str
    watchlistMovieIds: Optional[List[int]] = None


class RecommendationItem(BaseModel):
    movieId: int
    movie: MovieOut
    reason: str
    relevanceScore: Optional[float] = None


class RecommendationResponse(BaseModel):
    recommendations: List[RecommendationItem]
    reasoning: str


# ---------------------------------------------------------------------------
# Conversations / Chat
# ---------------------------------------------------------------------------

class ConversationCreate(BaseModel):
    title: str


class MessageSend(BaseModel):
    content: str


# ---------------------------------------------------------------------------
# Analytics
# ---------------------------------------------------------------------------

class StatsOut(BaseModel):
    totalMovies: int
    totalGenres: int
    featuredCount: int
    languages: List[str]
