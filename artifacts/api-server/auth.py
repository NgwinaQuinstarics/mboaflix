"""
Mboaflix API — Clerk authentication helpers.

Clerk passes the authenticated user's ID as the `x-clerk-user-id`
request header (set by the Clerk proxy middleware on the frontend).
These helpers extract that value and raise 401 when it's absent.
"""
from typing import Optional

from fastapi import HTTPException, Request


def get_clerk_user_id(request: Request) -> Optional[str]:
    """Return the Clerk user ID from the request header, or None."""
    return request.headers.get("x-clerk-user-id")


def require_auth(request: Request) -> str:
    """
    FastAPI dependency / helper that enforces authentication.

    Returns the Clerk user ID if present, otherwise raises HTTP 401.
    """
    user_id = get_clerk_user_id(request)
    if not user_id:
        raise HTTPException(status_code=401, detail="Unauthorized: missing x-clerk-user-id header")
    return user_id
