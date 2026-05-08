"""
Mboaflix API — centralised configuration.
All env-var reads live here; every other module imports from this file.
"""
import os

DATABASE_URL: str = os.environ.get("DATABASE_URL", "")

OPENAI_API_KEY: str = (
    os.environ.get("AI_INTEGRATIONS_OPENAI_API_KEY")
    or os.environ.get("OPENAI_API_KEY", "dummy-key")
)
OPENAI_BASE_URL: str = (
    os.environ.get("AI_INTEGRATIONS_OPENAI_BASE_URL")
    or os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1")
)

PORT: int = int(os.environ.get("PORT", "8080"))

# Application metadata
APP_TITLE = "Mboaflix Python API"
APP_DESCRIPTION = (
    "REST API for Mboaflix — a Netflix-style streaming platform "
    "celebrating Cameroonian cinema. Built with FastAPI + SQLAlchemy."
)
APP_VERSION = "2.0.0"

# AI model to use for recommendations and chat
AI_MODEL = "gpt-4o-mini"

# Maximum number of search results returned by /api/movies/search
SEARCH_MAX_RESULTS = 50

# Maximum films per director spotlight row
DIRECTOR_SPOTLIGHT_MAX = 10
