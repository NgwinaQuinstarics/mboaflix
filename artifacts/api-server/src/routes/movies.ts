import { Router, type IRouter } from "express";
import { eq, ilike, and, sql } from "drizzle-orm";
import { db, moviesTable } from "@workspace/db";
import {
  ListMoviesQueryParams,
  CreateMovieBody,
  GetMovieParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/movies", async (req, res): Promise<void> => {
  const parsed = ListMoviesQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { genre, search, featured } = parsed.data;

  const conditions = [];
  if (genre) conditions.push(eq(moviesTable.genre, genre));
  if (search) conditions.push(ilike(moviesTable.title, `%${search}%`));
  if (featured !== undefined) conditions.push(eq(moviesTable.featured, featured));

  const movies = await db
    .select()
    .from(moviesTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(moviesTable.createdAt);

  res.json(movies);
});

router.post("/movies", async (req, res): Promise<void> => {
  const parsed = CreateMovieBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [movie] = await db.insert(moviesTable).values(parsed.data).returning();
  res.status(201).json(movie);
});

router.get("/movies/featured", async (_req, res): Promise<void> => {
  const movies = await db
    .select()
    .from(moviesTable)
    .where(eq(moviesTable.featured, true))
    .orderBy(moviesTable.createdAt);
  res.json(movies);
});

router.get("/movies/genres", async (_req, res): Promise<void> => {
  const genres = await db
    .select({
      name: moviesTable.genre,
      count: sql<number>`cast(count(*) as integer)`,
    })
    .from(moviesTable)
    .groupBy(moviesTable.genre)
    .orderBy(moviesTable.genre);
  res.json(genres);
});

router.get("/movies/stats", async (_req, res): Promise<void> => {
  const [totalRow] = await db
    .select({ count: sql<number>`cast(count(*) as integer)` })
    .from(moviesTable);

  const genreRows = await db
    .select({ name: moviesTable.genre })
    .from(moviesTable)
    .groupBy(moviesTable.genre);

  const [featuredRow] = await db
    .select({ count: sql<number>`cast(count(*) as integer)` })
    .from(moviesTable)
    .where(eq(moviesTable.featured, true));

  const langRows = await db
    .select({ lang: moviesTable.language })
    .from(moviesTable)
    .groupBy(moviesTable.language);

  res.json({
    totalMovies: totalRow?.count ?? 0,
    totalGenres: genreRows.length,
    featuredCount: featuredRow?.count ?? 0,
    languages: langRows.map((r) => r.lang),
  });
});

router.get("/movies/:id", async (req, res): Promise<void> => {
  const params = GetMovieParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [movie] = await db
    .select()
    .from(moviesTable)
    .where(eq(moviesTable.id, params.data.id));

  if (!movie) {
    res.status(404).json({ error: "Movie not found" });
    return;
  }

  res.json(movie);
});

export default router;
