"""
Mboaflix API — application entry point.

This file is intentionally thin.  All business logic lives in:
  config.py       — environment configuration
  database.py     — SQLAlchemy engine + session factory
  auth.py         — Clerk authentication helpers
  models.py       — Pydantic request/response models
  serializers.py  — DB row → dict helpers
  recommender.py  — pure-Python relevance scoring engine
  routes/
    movies.py     — /api/movies/*
    directors.py  — /api/directors/*
    watchlist.py  — /api/watchlist/*
    ai.py         — /api/recommendations, /api/openai/*

Running:
  python main.py          (production / Replit workflow)
  uvicorn main:app --reload   (local development with hot-reload)
"""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import APP_DESCRIPTION, APP_TITLE, APP_VERSION, PORT
from routes.movies import router as movies_router
from routes.directors import router as directors_router
from routes.watchlist import router as watchlist_router
from routes.ai import router as ai_router


# ---------------------------------------------------------------------------
# Lifespan
# ---------------------------------------------------------------------------

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup / shutdown hooks (expand as needed)."""
    yield


# ---------------------------------------------------------------------------
# Application
# ---------------------------------------------------------------------------

app = FastAPI(
    title=APP_TITLE,
    description=APP_DESCRIPTION,
    version=APP_VERSION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Routers
# ---------------------------------------------------------------------------

app.include_router(movies_router)
app.include_router(directors_router)
app.include_router(watchlist_router)
app.include_router(ai_router)


# ---------------------------------------------------------------------------
# Health check
# ---------------------------------------------------------------------------

@app.get("/api/healthz", tags=["Health"])
def healthz():
    """Liveness probe — returns server info."""
    return {
        "status": "ok",
        "server": "Python FastAPI",
        "platform": "Mboaflix",
        "version": APP_VERSION,
    }


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    import uvicorn
    print(f"Starting {APP_TITLE} v{APP_VERSION} on port {PORT}", flush=True)
    uvicorn.run("main:app", host="0.0.0.0", port=PORT, reload=False)
