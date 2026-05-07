import { useState, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Search, ChevronRight, Play, Plus, Check } from "lucide-react";
import { Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  useGetFeaturedMovies,
  useListMovies,
  useListGenres,
  useGetWatchlist,
  useAddToWatchlist,
  useRemoveFromWatchlist,
  getGetWatchlistQueryKey,
  getListMoviesQueryKey,
} from "@workspace/api-client-react";
import { MovieRow } from "@/components/movie-row";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

const HERO_FALLBACK = "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=1400&q=80";

export default function BrowsePage() {
  const [search, setSearch] = useState("");
  const [selectedGenre, setSelectedGenre] = useState<string | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: featured = [], isLoading: loadingFeatured } = useGetFeaturedMovies();
  const { data: allMovies = [], isLoading: loadingMovies } = useListMovies(
    search || selectedGenre ? { search: search || undefined, genre: selectedGenre || undefined } : undefined
  );
  const { data: genres = [] } = useListGenres();
  const { data: watchlist = [] } = useGetWatchlist();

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

  const watchlistIds = useMemo(
    () => new Set(watchlist.map((w) => w.movieId)),
    [watchlist]
  );

  const toggleWatchlist = (movieId: number) => {
    if (watchlistIds.has(movieId)) {
      removeFromWatchlist.mutate({ movieId });
    } else {
      addToWatchlist.mutate({ data: { movieId } });
    }
  };

  const isFiltering = !!(search || selectedGenre);

  const moviesByGenre = useMemo(() => {
    if (isFiltering) return {};
    const map: Record<string, typeof allMovies> = {};
    allMovies.forEach((m) => {
      if (!map[m.genre]) map[m.genre] = [];
      map[m.genre].push(m);
    });
    return map;
  }, [allMovies, isFiltering]);

  const heroMovie = featured[0];
  const heroInWatchlist = heroMovie ? watchlistIds.has(heroMovie.id) : false;

  return (
    <div className="min-h-screen bg-background">
      {loadingFeatured ? (
        <Skeleton className="w-full h-[60vh]" />
      ) : heroMovie ? (
        <section className="relative h-[65vh] overflow-hidden">
          <img
            src={heroMovie.backdropUrl ?? heroMovie.posterUrl ?? HERO_FALLBACK}
            alt={heroMovie.title}
            className="w-full h-full object-cover"
            onError={(e) => { (e.target as HTMLImageElement).src = HERO_FALLBACK; }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-background via-background/60 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent" />

          <div className="absolute bottom-0 left-0 right-0 px-4 sm:px-8 lg:px-12 pb-10">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="max-w-lg"
            >
              <span className="text-xs font-bold px-2 py-0.5 rounded mb-3 inline-block uppercase tracking-wider" style={{ background: "#007A5E", color: "#fff" }}>
                Featured
              </span>
              <h1 className="text-4xl sm:text-5xl font-extrabold text-white mb-2 leading-tight">
                {heroMovie.title}
              </h1>
              <div className="flex items-center gap-3 text-sm text-white/70 mb-3">
                <span>{heroMovie.year}</span>
                <span>·</span>
                <span>{heroMovie.genre}</span>
                {heroMovie.duration && (
                  <>
                    <span>·</span>
                    <span>{heroMovie.duration}m</span>
                  </>
                )}
              </div>
              {heroMovie.description && (
                <p className="text-white/80 text-sm line-clamp-2 mb-5 leading-relaxed">
                  {heroMovie.description}
                </p>
              )}
              <div className="flex items-center gap-3">
                <Link href={`/movie/${heroMovie.id}`}>
                  <button
                    className="flex items-center gap-2 bg-white text-black hover:bg-white/90 transition-colors px-6 py-2.5 rounded-lg font-bold text-sm"
                    data-testid="button-play-hero"
                  >
                    <Play className="h-4 w-4 fill-black" />
                    Watch Now
                  </button>
                </Link>
                <button
                  onClick={() => toggleWatchlist(heroMovie.id)}
                  className="flex items-center gap-2 bg-white/20 hover:bg-white/30 text-white transition-colors px-6 py-2.5 rounded-lg font-bold text-sm backdrop-blur-sm"
                  data-testid="button-watchlist-hero"
                >
                  {heroInWatchlist ? (
                    <><Check className="h-4 w-4" />In Watchlist</>
                  ) : (
                    <><Plus className="h-4 w-4" />My Watchlist</>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        </section>
      ) : null}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col sm:flex-row gap-4 mb-8">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search movies..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setSelectedGenre(null); }}
              className="pl-10 bg-muted/50 border-border/60"
              data-testid="input-search"
            />
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1 flex-shrink-0" style={{ scrollbarWidth: "none" }}>
            <button
              onClick={() => { setSelectedGenre(null); setSearch(""); }}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex-shrink-0 ${
                !selectedGenre && !search ? "bg-primary text-primary-foreground" : "bg-muted/50 text-muted-foreground hover:text-foreground"
              }`}
              data-testid="button-genre-all"
            >
              All
            </button>
            {genres.map((g) => (
              <button
                key={g.name}
                onClick={() => { setSelectedGenre(g.name); setSearch(""); }}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex-shrink-0 ${
                  selectedGenre === g.name ? "bg-primary text-primary-foreground" : "bg-muted/50 text-muted-foreground hover:text-foreground"
                }`}
                data-testid={`button-genre-${g.name}`}
              >
                {g.name}
              </button>
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {loadingMovies ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
              {Array.from({ length: 12 }).map((_, i) => (
                <div key={i} className="space-y-2">
                  <Skeleton className="aspect-[2/3] rounded-lg" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              ))}
            </div>
          ) : isFiltering ? (
            <motion.div
              key="filtered"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-foreground">
                  {allMovies.length} {allMovies.length === 1 ? "result" : "results"}
                  {selectedGenre && ` in ${selectedGenre}`}
                  {search && ` for "${search}"`}
                </h2>
              </div>
              {allMovies.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <div className="text-4xl mb-4">🎬</div>
                  <p className="text-muted-foreground">No movies found. Try a different search.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                  {allMovies.map((movie, i) => (
                    <div key={movie.id} className="group relative" data-testid={`card-movie-${movie.id}`}>
                      <Link href={`/movie/${movie.id}`}>
                        <div className="relative overflow-hidden rounded-lg bg-muted cursor-pointer">
                          <div className="aspect-[2/3]">
                            <img
                              src={movie.posterUrl ?? "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=300&q=80"}
                              alt={movie.title}
                              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                              onError={(e) => { (e.target as HTMLImageElement).src = "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=300&q=80"; }}
                            />
                          </div>
                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                        </div>
                      </Link>
                      <button
                        onClick={() => toggleWatchlist(movie.id)}
                        className={`absolute top-2 right-2 p-1.5 rounded-full transition-all duration-200 ${
                          watchlistIds.has(movie.id)
                            ? "bg-primary text-primary-foreground"
                            : "bg-black/60 text-white opacity-0 group-hover:opacity-100 hover:bg-black/80"
                        }`}
                        data-testid={`button-watchlist-${movie.id}`}
                      >
                        {watchlistIds.has(movie.id) ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                      </button>
                      <div className="mt-2">
                        <Link href={`/movie/${movie.id}`}>
                          <h3 className="font-semibold text-sm text-foreground line-clamp-1 hover:text-primary cursor-pointer">{movie.title}</h3>
                        </Link>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
                          <span>{movie.year}</span>
                          <span>·</span>
                          <span className="font-semibold" style={{ color: "#CE1126" }}>{movie.genre}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="rows"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {featured.length > 0 && (
                <MovieRow
                  title="Featured"
                  movies={featured}
                  watchlistIds={watchlistIds}
                  onToggleWatchlist={toggleWatchlist}
                  isTogglingWatchlist={addToWatchlist.isPending || removeFromWatchlist.isPending}
                />
              )}
              {Object.entries(moviesByGenre).map(([genre, movies]) => (
                <div key={genre}>
                  <div className="flex items-center justify-between px-4 sm:px-6 lg:px-8 mb-1 mt-2">
                    <span />
                    <Link href="#">
                      <span className="text-xs text-muted-foreground hover:text-primary transition-colors flex items-center gap-1 cursor-pointer">
                        See all <ChevronRight className="h-3 w-3" />
                      </span>
                    </Link>
                  </div>
                  <MovieRow
                    title={genre}
                    movies={movies}
                    watchlistIds={watchlistIds}
                    onToggleWatchlist={toggleWatchlist}
                    isTogglingWatchlist={addToWatchlist.isPending || removeFromWatchlist.isPending}
                  />
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
