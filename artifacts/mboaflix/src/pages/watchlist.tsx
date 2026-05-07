import { useQueryClient } from "@tanstack/react-query";
import { Bookmark, Trash2, Play, Search } from "lucide-react";
import { Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  useGetWatchlist,
  useRemoveFromWatchlist,
  getGetWatchlistQueryKey,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

const POSTER_FALLBACK = "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=300&q=80";

export default function WatchlistPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: watchlist = [], isLoading } = useGetWatchlist();

  const removeFromWatchlist = useRemoveFromWatchlist({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetWatchlistQueryKey() });
        toast({ title: "Removed from watchlist" });
      },
    },
  });

  const handleRemove = (movieId: number) => {
    removeFromWatchlist.mutate({ movieId });
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-10">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3 mb-8"
        >
          <div className="p-2.5 rounded-xl bg-primary/15 border border-primary/30">
            <Bookmark className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-foreground" data-testid="text-watchlist-title">
              My Watchlist
            </h1>
            <p className="text-sm text-muted-foreground">
              {watchlist.length} {watchlist.length === 1 ? "movie" : "movies"} saved
            </p>
          </div>
        </motion.div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex gap-4">
                <Skeleton className="w-24 h-36 rounded-lg flex-shrink-0" />
                <div className="flex-1 space-y-2 py-2">
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-4 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : watchlist.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center justify-center py-24 text-center"
          >
            <div className="p-6 rounded-full bg-muted/40 border border-border mb-6">
              <Bookmark className="h-12 w-12 text-muted-foreground" />
            </div>
            <h2 className="text-xl font-bold text-foreground mb-2">Your watchlist is empty</h2>
            <p className="text-muted-foreground mb-8 max-w-xs">
              Start adding Cameroonian films you want to watch later.
            </p>
            <Link href="/browse">
              <Button className="bg-primary hover:bg-primary/90 text-primary-foreground gap-2" data-testid="button-browse-movies">
                <Search className="h-4 w-4" />
                Browse Movies
              </Button>
            </Link>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <AnimatePresence>
              {watchlist.map((item, index) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -20, scale: 0.95 }}
                  transition={{ duration: 0.3, delay: index * 0.04 }}
                  className="group flex gap-4 bg-card border border-border/60 rounded-xl p-3 hover:border-border transition-colors"
                  data-testid={`card-watchlist-${item.movieId}`}
                >
                  <Link href={`/movie/${item.movieId}`}>
                    <div className="relative w-24 h-36 flex-shrink-0 rounded-lg overflow-hidden bg-muted cursor-pointer">
                      <img
                        src={item.movie?.posterUrl ?? POSTER_FALLBACK}
                        alt={item.movie?.title}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        onError={(e) => { (e.target as HTMLImageElement).src = POSTER_FALLBACK; }}
                        data-testid={`img-watchlist-${item.movieId}`}
                      />
                    </div>
                  </Link>

                  <div className="flex-1 min-w-0 flex flex-col justify-between py-1">
                    <div>
                      <Link href={`/movie/${item.movieId}`}>
                        <h3
                          className="font-bold text-foreground line-clamp-2 hover:text-primary transition-colors cursor-pointer text-sm mb-1"
                          data-testid={`text-watchlist-title-${item.movieId}`}
                        >
                          {item.movie?.title}
                        </h3>
                      </Link>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-2">
                        <span>{item.movie?.year}</span>
                        <span>·</span>
                        <span className="text-primary font-medium">{item.movie?.genre}</span>
                      </div>
                      {item.movie?.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                          {item.movie.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 mt-3">
                      <Link href={`/movie/${item.movieId}`}>
                        <button
                          className="flex items-center gap-1.5 text-xs font-semibold bg-white text-black hover:bg-white/90 transition-colors px-3 py-1.5 rounded-lg"
                          data-testid={`button-play-${item.movieId}`}
                        >
                          <Play className="h-3 w-3 fill-black" />
                          Play
                        </button>
                      </Link>
                      <button
                        onClick={() => handleRemove(item.movieId)}
                        disabled={removeFromWatchlist.isPending}
                        className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-destructive transition-colors px-3 py-1.5 rounded-lg hover:bg-destructive/10"
                        data-testid={`button-remove-${item.movieId}`}
                      >
                        <Trash2 className="h-3 w-3" />
                        Remove
                      </button>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}
