import { useParams, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Star, Clock, Calendar, User, Globe, Plus, Check, Play } from "lucide-react";
import { motion } from "framer-motion";
import {
  useGetMovie,
  getGetMovieQueryKey,
  useGetWatchlist,
  useAddToWatchlist,
  useRemoveFromWatchlist,
  getGetWatchlistQueryKey,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useMemo } from "react";

const POSTER_FALLBACK = "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=400&q=80";
const BACKDROP_FALLBACK = "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=1400&q=80";

export default function MovieDetailPage() {
  const params = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const id = parseInt(params.id ?? "0");

  const { data: movie, isLoading, error } = useGetMovie(id, {
    query: {
      enabled: !!id,
      queryKey: getGetMovieQueryKey(id),
    },
  });

  const { data: watchlist = [] } = useGetWatchlist();
  const watchlistIds = useMemo(() => new Set(watchlist.map((w) => w.movieId)), [watchlist]);
  const inWatchlist = movie ? watchlistIds.has(movie.id) : false;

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

  const handleWatchlist = () => {
    if (!movie) return;
    if (inWatchlist) {
      removeFromWatchlist.mutate({ movieId: movie.id });
    } else {
      addToWatchlist.mutate({ data: { movieId: movie.id } });
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background pt-4">
        <div className="relative h-[50vh]">
          <Skeleton className="w-full h-full" />
        </div>
        <div className="max-w-4xl mx-auto px-4 sm:px-8 py-8">
          <Skeleton className="h-10 w-64 mb-4" />
          <Skeleton className="h-4 w-full mb-2" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </div>
    );
  }

  if (error || !movie) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center text-center px-4">
        <div className="text-6xl mb-4">🎬</div>
        <h1 className="text-2xl font-bold text-foreground mb-2">Movie not found</h1>
        <p className="text-muted-foreground mb-6">This film doesn't exist in our catalog.</p>
        <Button onClick={() => setLocation("/browse")} data-testid="button-back-browse">
          Back to Browse
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="relative h-[55vh] overflow-hidden">
        <img
          src={movie.backdropUrl ?? movie.posterUrl ?? BACKDROP_FALLBACK}
          alt={movie.title}
          className="w-full h-full object-cover"
          onError={(e) => { (e.target as HTMLImageElement).src = BACKDROP_FALLBACK; }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-background/80 to-transparent" />

        <button
          onClick={() => setLocation("/browse")}
          className="absolute top-6 left-4 sm:left-8 flex items-center gap-2 text-white/80 hover:text-white transition-colors bg-black/30 hover:bg-black/50 px-4 py-2 rounded-lg backdrop-blur-sm"
          data-testid="button-back"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="text-sm font-medium">Back</span>
        </button>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-8 -mt-32 relative z-10 pb-16">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col sm:flex-row gap-8"
        >
          <div className="flex-shrink-0">
            <div className="w-44 sm:w-52 rounded-xl overflow-hidden shadow-2xl border border-border/40">
              <img
                src={movie.posterUrl ?? POSTER_FALLBACK}
                alt={movie.title}
                className="w-full aspect-[2/3] object-cover"
                onError={(e) => { (e.target as HTMLImageElement).src = POSTER_FALLBACK; }}
                data-testid="img-movie-poster"
              />
            </div>
          </div>

          <div className="flex-1 pt-4 sm:pt-16">
            {movie.featured && (
              <span className="bg-primary text-primary-foreground text-xs font-bold px-2.5 py-1 rounded uppercase tracking-wider mb-3 inline-block">
                Featured
              </span>
            )}
            <h1
              className="text-3xl sm:text-4xl font-extrabold text-foreground mb-3 leading-tight"
              data-testid="text-movie-title"
            >
              {movie.title}
            </h1>

            <div className="flex flex-wrap items-center gap-3 mb-5">
              {movie.rating && (
                <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold border" style={{ background: "rgba(252,209,22,0.15)", color: "#FCD116", borderColor: "rgba(252,209,22,0.3)" }}>
                  <Star className="h-3.5 w-3.5" style={{ fill: "#FCD116", color: "#FCD116" }} />
                  {movie.rating.toFixed(1)}
                </span>
              )}
              <span className="flex items-center gap-1.5 text-sm text-muted-foreground bg-muted/50 px-3 py-1 rounded-full">
                <Calendar className="h-3.5 w-3.5" />
                {movie.year}
              </span>
              {movie.duration && (
                <span className="flex items-center gap-1.5 text-sm text-muted-foreground bg-muted/50 px-3 py-1 rounded-full">
                  <Clock className="h-3.5 w-3.5" />
                  {movie.duration} min
                </span>
              )}
              <span className="text-sm font-semibold px-3 py-1 rounded-full border" style={{ background: "rgba(206,17,38,0.15)", color: "#CE1126", borderColor: "rgba(206,17,38,0.3)" }}>
                {movie.genre}
              </span>
              {movie.language && (
                <span className="flex items-center gap-1.5 text-sm text-muted-foreground bg-muted/50 px-3 py-1 rounded-full">
                  <Globe className="h-3.5 w-3.5" />
                  {movie.language}
                </span>
              )}
            </div>

            {movie.description && (
              <p
                className="text-muted-foreground leading-relaxed text-base mb-6"
                data-testid="text-movie-description"
              >
                {movie.description}
              </p>
            )}

            {movie.director && (
              <div className="flex items-center gap-2 mb-6">
                <User className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">
                  Directed by{" "}
                  <span className="text-foreground font-medium">{movie.director}</span>
                </span>
              </div>
            )}

            <div className="flex items-center gap-3 flex-wrap">
              <Button
                size="lg"
                className="bg-white text-black hover:bg-white/90 gap-2 font-bold"
                data-testid="button-play"
              >
                <Play className="h-4 w-4 fill-black" />
                Play
              </Button>

              <Button
                size="lg"
                variant="outline"
                onClick={handleWatchlist}
                disabled={addToWatchlist.isPending || removeFromWatchlist.isPending}
                className={`gap-2 font-medium ${inWatchlist ? "border-primary/50 text-primary bg-primary/10" : ""}`}
                data-testid="button-watchlist"
              >
                {inWatchlist ? (
                  <><Check className="h-4 w-4" />In Watchlist</>
                ) : (
                  <><Plus className="h-4 w-4" />Add to Watchlist</>
                )}
              </Button>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
