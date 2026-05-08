"""
Mboaflix API — database session factory.

Provides:
  - `engine`  — shared SQLAlchemy engine
  - `SessionLocal` — session factory
  - `get_db()` — FastAPI dependency that yields a session and closes it
"""
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from config import DATABASE_URL

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db():
    """FastAPI dependency: yields a DB session then closes it."""
    db: Session = SessionLocal()
    try:
        yield db
    finally:
        db.close()
