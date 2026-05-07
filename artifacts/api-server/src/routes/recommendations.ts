import { Router, type IRouter } from "express";
import { getAuth } from "@clerk/express";
import { db, moviesTable } from "@workspace/db";
import { openai } from "@workspace/integrations-openai-ai-server";
import { GetAiRecommendationsBody } from "@workspace/api-zod";
import { inArray } from "drizzle-orm";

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

router.post("/recommendations", requireAuth, async (req: any, res): Promise<void> => {
  const parsed = GetAiRecommendationsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { prompt, watchlistMovieIds } = parsed.data;

  const allMovies = await db.select().from(moviesTable);

  const movieList = allMovies
    .map((m) => `ID:${m.id} | "${m.title}" (${m.year}) | Genre: ${m.genre} | Director: ${m.director} | Rating: ${m.rating ?? "N/A"} | Language: ${m.language}`)
    .join("\n");

  const watchlistContext = watchlistMovieIds && watchlistMovieIds.length > 0
    ? `\nUser's watchlist movie IDs: ${watchlistMovieIds.join(", ")}`
    : "";

  const systemPrompt = `You are Mboaflix's AI recommendation engine, specialized in Cameroonian cinema. 
Given a user's mood/preference and a catalog of available movies, recommend 3-5 movies that best match.
Return ONLY valid JSON in this exact format:
{
  "recommendations": [
    { "movieId": <number>, "reason": "<1-2 sentence reason why this matches the user's request>" }
  ],
  "reasoning": "<brief overall explanation of your recommendation strategy>"
}
Only recommend movies from the provided catalog. Use movie IDs exactly as listed.`;

  const userMessage = `User preference: "${prompt}"${watchlistContext}

Available movies:
${movieList}

Recommend 3-5 movies from this catalog that best match the user's preference.`;

  const response = await openai.chat.completions.create({
    model: "gpt-5-mini",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userMessage },
    ],
    response_format: { type: "json_object" },
  });

  const content = response.choices[0]?.message?.content ?? "{}";
  let parsed2: { recommendations?: Array<{ movieId: number; reason: string }>; reasoning?: string };
  try {
    parsed2 = JSON.parse(content);
  } catch {
    res.status(500).json({ error: "Failed to parse AI response" });
    return;
  }

  const recs = parsed2.recommendations ?? [];
  const movieIds = recs.map((r) => r.movieId).filter(Boolean);

  const movies = movieIds.length > 0
    ? await db.select().from(moviesTable).where(inArray(moviesTable.id, movieIds))
    : [];

  const movieMap = new Map(movies.map((m) => [m.id, m]));

  const recommendations = recs
    .filter((r) => movieMap.has(r.movieId))
    .map((r) => ({
      movieId: r.movieId,
      movie: movieMap.get(r.movieId)!,
      reason: r.reason,
    }));

  res.json({
    recommendations,
    reasoning: parsed2.reasoning ?? "",
  });
});

export default router;
