import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, watchlistTable, moviesTable } from "@workspace/db";
import { getAuth } from "@clerk/express";
import {
  AddToWatchlistBody,
  RemoveFromWatchlistParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

function requireAuth(req: any, res: any, next: any) {
  const auth = getAuth(req);
  const userId = auth?.sessionClaims?.userId || auth?.userId;
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  req.userId = userId;
  next();
}

router.get("/watchlist", requireAuth, async (req: any, res): Promise<void> => {
  const items = await db
    .select()
    .from(watchlistTable)
    .innerJoin(moviesTable, eq(watchlistTable.movieId, moviesTable.id))
    .where(eq(watchlistTable.userId, req.userId))
    .orderBy(watchlistTable.addedAt);

  const result = items.map((item) => ({
    ...item.watchlist,
    movie: item.movies,
  }));

  res.json(result);
});

router.post("/watchlist", requireAuth, async (req: any, res): Promise<void> => {
  const parsed = AddToWatchlistBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [existing] = await db
    .select()
    .from(watchlistTable)
    .where(
      and(
        eq(watchlistTable.userId, req.userId),
        eq(watchlistTable.movieId, parsed.data.movieId),
      ),
    );

  if (existing) {
    const [movie] = await db
      .select()
      .from(moviesTable)
      .where(eq(moviesTable.id, existing.movieId));
    res.status(201).json({ ...existing, movie });
    return;
  }

  const [item] = await db
    .insert(watchlistTable)
    .values({ userId: req.userId, movieId: parsed.data.movieId })
    .returning();

  const [movie] = await db
    .select()
    .from(moviesTable)
    .where(eq(moviesTable.id, item.movieId));

  res.status(201).json({ ...item, movie });
});

router.delete("/watchlist/:movieId", requireAuth, async (req: any, res): Promise<void> => {
  const params = RemoveFromWatchlistParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [deleted] = await db
    .delete(watchlistTable)
    .where(
      and(
        eq(watchlistTable.userId, req.userId),
        eq(watchlistTable.movieId, params.data.movieId),
      ),
    )
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Watchlist item not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
