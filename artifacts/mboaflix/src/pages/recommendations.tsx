import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Sparkles, Send, Plus, Check, Loader2, Film } from "lucide-react";
import { Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  useGetAiRecommendations,
  useGetWatchlist,
  useAddToWatchlist,
  useRemoveFromWatchlist,
  getGetWatchlistQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useMemo } from "react";

const POSTER_FALLBACK = "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=300&q=80";

const SUGGESTION_PROMPTS = [
  "Something funny and light-hearted from the 2010s",
  "A gripping drama about family and identity",
  "An action film with strong female leads",
  "A romantic story set in Douala or Yaounde",
  "A thought-provoking film about modern Cameroon",
];

interface RecommendationMovie {
  movieId: number;
  reason: string;
  movie?: {
    id: number;
    title: string;
    description?: string | null;
    genre: string;
    year: number;
    duration?: number | null;
    director?: string | null;
    posterUrl?: string | null;
    rating?: number | null;
  };
}

export default function RecommendationsPage() {
  const [prompt, setPrompt] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: watchlist = [] } = useGetWatchlist();
  const watchlistIds = useMemo(() => new Set(watchlist.map((w) => w.movieId)), [watchlist]);

  const getRecommendations = useGetAiRecommendations({
    mutation: {
      onError: () => {
        toast({ title: "Could not get recommendations", description: "Please try again.", variant: "destructive" });
      },
    },
  });

  const addToWatchlist = useAddToWatchlist({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetWatchlistQueryKey() });
        toast({ title: "Added to watchlist" });
      },
    },
  });
  const removeFromWatchlist = useRemoveFromWatchlist({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetWatchlistQueryKey() });
        toast({ title: "Removed from watchlist" });
      },
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    getRecommendations.mutate({
      data: {
        prompt: prompt.trim(),
        watchlistMovieIds: Array.from(watchlistIds),
      },
    });
  };

  const handleSuggestion = (text: string) => {
    setPrompt(text);
    getRecommendations.mutate({
      data: {
        prompt: text,
        watchlistMovieIds: Array.from(watchlistIds),
      },
    });
  };

  const toggleWatchlist = (movieId: number) => {
    if (watchlistIds.has(movieId)) {
      removeFromWatchlist.mutate({ movieId });
    } else {
      addToWatchlist.mutate({ data: { movieId } });
    }
  };

  const recommendations: RecommendationMovie[] = (getRecommendations.data as any)?.recommendations ?? [];
  const reasoning: string = (getRecommendations.data as any)?.reasoning ?? "";

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-10">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2.5 rounded-xl bg-primary/15 border border-primary/30">
              <Sparkles className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-foreground" data-testid="text-page-title">
                AI Movie Recommendations
              </h1>
              <p className="text-sm text-muted-foreground">
                Describe your mood and we'll find the perfect Cameroonian film
              </p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-card border border-border/60 rounded-2xl p-6 mb-6"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <Textarea
              placeholder="Describe what you're in the mood for... e.g. 'Something funny and uplifting' or 'A dramatic story about Cameroonian youth'"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="min-h-24 bg-muted/40 border-border/60 resize-none text-base placeholder:text-muted-foreground/60"
              data-testid="input-prompt"
            />
            <div className="flex items-center justify-between gap-4">
              <p className="text-xs text-muted-foreground">
                Powered by AI trained on Cameroonian cinema preferences
              </p>
              <Button
                type="submit"
                disabled={!prompt.trim() || getRecommendations.isPending}
                className="bg-primary hover:bg-primary/90 text-primary-foreground gap-2 font-bold"
                data-testid="button-get-recommendations"
              >
                {getRecommendations.isPending ? (
                  <><Loader2 className="h-4 w-4 animate-spin" />Finding films...</>
                ) : (
                  <><Send className="h-4 w-4" />Get Recommendations</>
                )}
              </Button>
            </div>
          </form>
        </motion.div>

        {!getRecommendations.data && !getRecommendations.isPending && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
          >
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Try a prompt like:
            </p>
            <div className="flex flex-col gap-2">
              {SUGGESTION_PROMPTS.map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => handleSuggestion(suggestion)}
                  className="text-left px-4 py-3 rounded-xl bg-muted/30 border border-border/40 hover:border-primary/40 hover:bg-primary/5 text-sm text-muted-foreground hover:text-foreground transition-all duration-200"
                  data-testid={`button-suggestion-${suggestion.slice(0, 20).toLowerCase().replace(/\s/g, "-")}`}
                >
                  "{suggestion}"
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {getRecommendations.isPending && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
              className="p-4 rounded-full bg-primary/10 border border-primary/20 mb-4"
            >
              <Sparkles className="h-8 w-8 text-primary" />
            </motion.div>
            <p className="text-muted-foreground text-sm">Analyzing your preferences and curating films...</p>
          </div>
        )}

        <AnimatePresence mode="wait">
          {recommendations.length > 0 && (
            <motion.div
              key="results"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-6"
            >
              {reasoning && (
                <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 mb-6">
                  <div className="flex items-start gap-2">
                    <Sparkles className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-muted-foreground leading-relaxed">{reasoning}</p>
                  </div>
                </div>
              )}

              <h2 className="text-lg font-bold text-foreground mb-4" data-testid="text-recommendations-title">
                {recommendations.length} recommendations for you
              </h2>

              <div className="space-y-4">
                {recommendations.map((rec, index) => (
                  <motion.div
                    key={rec.movieId}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.08 }}
                    className="group flex gap-4 bg-card border border-border/60 rounded-xl p-4 hover:border-border transition-colors"
                    data-testid={`card-recommendation-${rec.movieId}`}
                  >
                    <Link href={`/movie/${rec.movieId}`}>
                      <div className="relative w-20 h-28 flex-shrink-0 rounded-lg overflow-hidden bg-muted cursor-pointer">
                        <img
                          src={rec.movie?.posterUrl ?? POSTER_FALLBACK}
                          alt={rec.movie?.title}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          onError={(e) => { (e.target as HTMLImageElement).src = POSTER_FALLBACK; }}
                        />
                        <div className="absolute top-1 left-1 bg-primary text-primary-foreground text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center">
                          {index + 1}
                        </div>
                      </div>
                    </Link>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <Link href={`/movie/${rec.movieId}`}>
                          <h3
                            className="font-bold text-foreground hover:text-primary transition-colors cursor-pointer line-clamp-1"
                            data-testid={`text-rec-title-${rec.movieId}`}
                          >
                            {rec.movie?.title ?? `Movie #${rec.movieId}`}
                          </h3>
                        </Link>
                        <button
                          onClick={() => toggleWatchlist(rec.movieId)}
                          disabled={addToWatchlist.isPending || removeFromWatchlist.isPending}
                          className={`flex-shrink-0 p-1.5 rounded-full transition-all duration-200 ${
                            watchlistIds.has(rec.movieId)
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted/50 text-muted-foreground hover:text-foreground"
                          }`}
                          data-testid={`button-watchlist-${rec.movieId}`}
                        >
                          {watchlistIds.has(rec.movieId) ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-2">
                        {rec.movie?.year && <span>{rec.movie.year}</span>}
                        {rec.movie?.genre && <><span>·</span><span className="text-primary font-medium">{rec.movie.genre}</span></>}
                        {rec.movie?.duration && <><span>·</span><span>{rec.movie.duration}m</span></>}
                      </div>

                      <div className="bg-primary/5 border border-primary/15 rounded-lg p-2.5">
                        <div className="flex items-start gap-1.5">
                          <Sparkles className="h-3 w-3 text-primary flex-shrink-0 mt-0.5" />
                          <p className="text-xs text-muted-foreground leading-relaxed" data-testid={`text-rec-reason-${rec.movieId}`}>
                            {rec.reason}
                          </p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>

              <div className="mt-8 text-center">
                <p className="text-muted-foreground text-sm mb-4">Not quite what you wanted?</p>
                <Button
                  variant="outline"
                  onClick={() => {
                    setPrompt("");
                    getRecommendations.reset();
                  }}
                  className="gap-2"
                  data-testid="button-try-again"
                >
                  <Film className="h-4 w-4" />
                  Try a different prompt
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
