#!/usr/bin/env python3
"""
Mboaflix Admin CLI
==================
A command-line tool for managing the Mboaflix catalog and database.

Usage:
  python cli.py stats                  — print catalog statistics
  python cli.py list-directors         — list directors + film counts
  python cli.py list-movies            — list all movies
  python cli.py list-movies --genre Drama
  python cli.py search <query>         — search the catalog
  python cli.py test-recommender <q>   — run recommender against a query
  python cli.py healthz                — check API health

Examples:
  python cli.py stats
  python cli.py search "Bekolo"
  python cli.py test-recommender "I want a comedy set in Yaounde"
"""
import argparse
import json
import sys

# Ensure local modules are importable when run from the api-server directory
import os
sys.path.insert(0, os.path.dirname(__file__))

from sqlalchemy import text

from config import DATABASE_URL
from database import SessionLocal
from recommender import rank_movies
from serializers import row_to_movie


def get_db():
    return SessionLocal()


# ---------------------------------------------------------------------------
# Commands
# ---------------------------------------------------------------------------

def cmd_stats(args):
    db = get_db()
    try:
        total = db.execute(text("SELECT COUNT(*) AS c FROM movies")).fetchone().c
        genres = db.execute(text("SELECT COUNT(DISTINCT genre) AS c FROM movies")).fetchone().c
        featured = db.execute(text("SELECT COUNT(*) AS c FROM movies WHERE featured = true")).fetchone().c
        languages = db.execute(text("SELECT ARRAY_AGG(DISTINCT language) AS langs FROM movies")).fetchone().langs
        directors = db.execute(text("SELECT COUNT(DISTINCT director) AS c FROM movies")).fetchone().c

        print("\n=== Mboaflix Catalog Stats ===")
        print(f"  Total films    : {total}")
        print(f"  Genres         : {genres}")
        print(f"  Featured       : {featured}")
        print(f"  Directors      : {directors}")
        print(f"  Languages      : {', '.join(sorted(languages or []))}")
        print()
    finally:
        db.close()


def cmd_list_directors(args):
    db = get_db()
    try:
        rows = db.execute(
            text("""
                SELECT director, COUNT(*) AS n, ROUND(AVG(rating)::NUMERIC, 2) AS avg_r
                FROM movies GROUP BY director ORDER BY n DESC, director
            """)
        ).fetchall()
        print(f"\n{'Director':<35} {'Films':>6} {'Avg Rating':>12}")
        print("-" * 55)
        for r in rows:
            avg = f"{r.avg_r:.2f}" if r.avg_r else "—"
            print(f"{r.director:<35} {r.n:>6} {avg:>12}")
        print()
    finally:
        db.close()


def cmd_list_movies(args):
    db = get_db()
    try:
        genre_filter = f"WHERE genre = '{args.genre}'" if args.genre else ""
        rows = db.execute(
            text(f"SELECT * FROM movies {genre_filter} ORDER BY year DESC")
        ).fetchall()
        print(f"\n{'ID':>4}  {'Year':>5}  {'Title':<40}  {'Genre':<18}  {'Director'}")
        print("-" * 90)
        for r in rows:
            print(f"{r.id:>4}  {r.year:>5}  {r.title:<40}  {r.genre:<18}  {r.director}")
        print(f"\n{len(rows)} film(s)\n")
    finally:
        db.close()


def cmd_search(args):
    db = get_db()
    term = " ".join(args.query)
    try:
        like = f"%{term}%"
        rows = db.execute(
            text("""
                SELECT * FROM movies
                WHERE LOWER(title) LIKE LOWER(:like)
                   OR LOWER(director) LIKE LOWER(:like)
                   OR LOWER(description) LIKE LOWER(:like)
                   OR LOWER(language) LIKE LOWER(:like)
                ORDER BY title
            """),
            {"like": like},
        ).fetchall()
        print(f"\nSearch results for '{term}':")
        if not rows:
            print("  No results found.")
        for r in rows:
            matched = []
            t = term.lower()
            if t in (r.title or "").lower(): matched.append("title")
            if t in (r.director or "").lower(): matched.append("director")
            if t in (r.language or "").lower(): matched.append("language")
            if t in (r.description or "").lower(): matched.append("description")
            print(f"  [{r.id}] {r.title} ({r.year}) — {r.director} — matched: {', '.join(matched)}")
        print()
    finally:
        db.close()


def cmd_test_recommender(args):
    db = get_db()
    query = " ".join(args.query)
    try:
        rows = db.execute(text("SELECT * FROM movies ORDER BY created_at")).fetchall()
        catalog = [row_to_movie(r) for r in rows]
        ranked = rank_movies(query, catalog, top_n=5)
        print(f"\nRecommender results for: '{query}'")
        print("-" * 60)
        for i, s in enumerate(ranked, 1):
            m = s.movie
            print(f"  {i}. [{m['id']}] {m['title']} ({m['year']}) — Score: {s.score:.4f}")
            print(f"     Genre: {m['genre']} | Director: {m['director']}")
            breakdown = ", ".join(f"{k}={v:.2f}" for k, v in s.breakdown.items())
            print(f"     Breakdown: {breakdown}")
        print()
    finally:
        db.close()


def cmd_healthz(args):
    import urllib.request
    port = os.environ.get("PORT", "8080")
    try:
        with urllib.request.urlopen(f"http://localhost:{port}/api/healthz", timeout=3) as r:
            data = json.loads(r.read())
            print(f"\nAPI Health: {data}")
    except Exception as e:
        print(f"\nAPI unreachable: {e}")
    print()


# ---------------------------------------------------------------------------
# Argument parser
# ---------------------------------------------------------------------------

def main():
    parser = argparse.ArgumentParser(
        description="Mboaflix Admin CLI",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    sub = parser.add_subparsers(dest="command")

    sub.add_parser("stats", help="Print catalog statistics")

    sub.add_parser("list-directors", help="List all directors with film counts")

    lm = sub.add_parser("list-movies", help="List movies, optionally filtered by genre")
    lm.add_argument("--genre", default=None, help="Filter by genre")

    sr = sub.add_parser("search", help="Search the catalog")
    sr.add_argument("query", nargs="+", help="Search query")

    tr = sub.add_parser("test-recommender", help="Test the Python recommender engine")
    tr.add_argument("query", nargs="+", help="Preference / mood query")

    sub.add_parser("healthz", help="Check API health")

    args = parser.parse_args()
    if not args.command:
        parser.print_help()
        sys.exit(0)

    dispatch = {
        "stats": cmd_stats,
        "list-directors": cmd_list_directors,
        "list-movies": cmd_list_movies,
        "search": cmd_search,
        "test-recommender": cmd_test_recommender,
        "healthz": cmd_healthz,
    }
    dispatch[args.command](args)


if __name__ == "__main__":
    main()
