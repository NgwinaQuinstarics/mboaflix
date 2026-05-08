import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, ChevronRight, Play, Plus, Check, X, Film, User } from "lucide-react";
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
} from "@workspace/api-client-react";
import { MovieRow } from "@/components/movie-row";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

const HERO_FALLBACK = "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=1400&q=80";
const POSTER_FALLBACK = "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=300&q=80";

const FIELD_LABELS: Record<string, { label: string; color: string }> = {
  title:       { label: "Title",       color: "#007A5E" },
  director:    { label: "Director",    color: "#CE1126" },
  language:    { label: "Language",    color: "#FCD116" },
  description: { label: "Description", color: "#666" },
};

type SearchResult = {
  id: number;
  title: string;
  posterUrl?: string | null;
  backdropUrl?: string | null;
  genre: string;
  year: number;
  duration?: number | null;
  director: string;
  rating?: number | null;
  language: string;
  matchedFields: string[];
};

type SearchResponse = {
  query: string;
  total: number;
  results: SearchResult[];
};

type Director = {
  name: string;
  filmCount: number;
  avgRating: number | null;
  topRatedTitle: string | null;
  genres: string[];
  languages: string[];
};

type DirectorMoviesResponse = {
  director: string;
  filmCount: number;
  movies: Array<{
    id: number;
    title: string;
    posterUrl?: string | null;
    backdropUrl?: string | null;
    genre: string;
    year: number;
    duration?: number | null;
    director: string;
    rating?: number | null;
    language: string;
    featured: boolean;
  }>;
};

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

function useSearch(query: string) {
  const [data, setData] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!query.trim()) { setData(null); return; }
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    fetch(`/api/movies/search?q=${encodeURIComponent(query)}&limit=30`, { signal: controller.signal })
      .then((r) => r.json())
      .then((d: SearchResponse) => { setData(d); setLoading(false); })
      .catch((err) => { if (err.name !== "AbortError") setLoading(false); });
    return () => controller.abort();
  }, [query]);

  return { data, loading };
}

// Fetch directors with 2+ films for the spotlight
function useDirectors() {
  return useQuery<Director[]>({
    queryKey: ["directors"],
    queryFn: () => fetch("/api/directors").then((r) => r.json()),
    staleTime: 5 * 60 * 1000,
  });
}

// Fetch films by a specific director for the expanded spotlight view
function useDirectorMovies(directorName: string | null) {
  return useQuery<DirectorMoviesResponse>({
    queryKey: ["director-movies", directorName],
    queryFn: () =>
      fetch(`/api/directors/${encodeURIComponent(directorName!)}/movies`).then((r) => r.json()),
    enabled: !!directorName,
    staleTime: 5 * 60 * 1000,
  });
}

/* ─────────────────────────────── Director Card ─────────────────────────── */
function DirectorCard({
  director,
  isSelected,
  onClick,
}: {
  director: Director;
  isSelected: boolean;
  onClick: () => void;
}) {
  return (
    <motion.button
      onClick={onClick}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.97 }}
      className={`flex-shrink-0 w-44 p-4 rounded-xl border text-left transition-all duration-200 ${
        isSelected
          ? "border-primary bg-primary/10"
          : "border-border/50 bg-muted/30 hover:bg-muted/60 hover:border-border"
      }`}
    >
      <div
        className="w-10 h-10 rounded-full flex items-center justify-center mb-3 font-bold text-sm"
        style={{ background: isSelected ? "#007A5E" : "#1a1a1a", color: isSelected ? "#fff" : "#007A5E",
          border: `2px solid ${isSelected ? "#007A5E" : "#007A5E44"}` }}
      >
        {director.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
      </div>
      <p className="font-semibold text-sm text-foreground line-clamp-2 leading-tight mb-1">
        {director.name}
      </p>
      <p className="text-xs text-muted-foreground">
        {director.filmCount} film{director.filmCount !== 1 ? "s" : ""}
      </p>
      {director.avgRating && (
        <p className="text-xs font-semibold mt-1" style={{ color: "#FCD116" }}>
          ★ {director.avgRating.toFixed(1)} avg
        </p>
      )}
      {director.genres.length > 0 && (
        <p className="text-[10px] text-muted-foreground mt-1 line-clamp-1">
          {director.genres.slice(0, 2).join(" · ")}
        </p>
      )}
    </motion.button>
  );
}

/* ─────────────────────────────── Browse Page ───────────────────────────── */
export default function BrowsePage() {
  const [rawSearch, setRawSearch] = useState("");
  const [selectedGenre, setSelectedGenre] = useState<string | null>(null);
  const [spotlightDirector, setSpotlightDirector] = useState<string | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const debouncedSearch = useDebounce(rawSearch, 300);
  const isSearching = debouncedSearch.trim().length > 0;

  const { data: searchResponse, loading: searchLoading } = useSearch(debouncedSearch);

  const { data: featured = [], isLoading: loadingFeatured } = useGetFeaturedMovies();
  const { data: allMovies = [], isLoading: loadingMovies } = useListMovies(
    !isSearching && selectedGenre ? { genre: selectedGenre } : undefined
  );
  const { data: genres = [] } = useListGenres();
  const { data: watchlist = [] } = useGetWatchlist();
  const { data: directors = [] } = useDirectors();
  const { data: directorMoviesData } = useDirectorMovies(spotlightDirector);

  const addToWatchlist = useAddToWatchlist({
    mutation: {
      onSuccess: () => { queryClient.invalidateQueries({ queryKey: getGetWatchlistQueryKey() }); toast({ title: "Added to watchlist" }); },
    },
  });
  const removeFromWatchlist = useRemoveFromWatchlist({
    mutation: {
      onSuccess: () => { queryClient.invalidateQueries({ queryKey: getGetWatchlistQueryKey() }); toast({ title: "Removed from watchlist" }); },
    },
  });

  const watchlistIds = useMemo(() => new Set(watchlist.map((w) => w.movieId)), [watchlist]);

  const toggleWatchlist = (movieId: number) => {
    if (watchlistIds.has(movieId)) removeFromWatchlist.mutate({ movieId });
    else addToWatchlist.mutate({ data: { movieId } });
  };

  const moviesByGenre = useMemo(() => {
    if (isSearching || selectedGenre) return {};
    const map: Record<string, typeof allMovies> = {};
    allMovies.forEach((m) => { if (!map[m.genre]) map[m.genre] = []; map[m.genre].push(m); });
    return map;
  }, [allMovies, isSearching, selectedGenre]);

  // Only show directors with 2+ films in spotlight
  const spotlightDirectors = directors.filter((d) => d.filmCount >= 2);

  const heroMovie = featured[0];
  const heroInWatchlist = heroMovie ? watchlistIds.has(heroMovie.id) : false;

  return (
    <div className="min-h-screen bg-background">
      {/* ── Hero ── */}
      {!isSearching && (
        <>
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
                <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="max-w-lg">
                  <span className="text-xs font-bold px-2 py-0.5 rounded mb-3 inline-block uppercase tracking-wider" style={{ background: "#007A5E", color: "#fff" }}>
                    Featured
                  </span>
                  <h1 className="text-4xl sm:text-5xl font-extrabold text-white mb-2 leading-tight">{heroMovie.title}</h1>
                  <div className="flex items-center gap-3 text-sm text-white/70 mb-3">
                    <span>{heroMovie.year}</span><span>·</span><span>{heroMovie.genre}</span>
                    {heroMovie.duration && <><span>·</span><span>{heroMovie.duration}m</span></>}
                  </div>
                  {heroMovie.description && (
                    <p className="text-white/80 text-sm line-clamp-2 mb-5 leading-relaxed">{heroMovie.description}</p>
                  )}
                  <div className="flex items-center gap-3">
                    <Link href={`/movie/${heroMovie.id}`}>
                      <button className="flex items-center gap-2 bg-white text-black hover:bg-white/90 transition-colors px-6 py-2.5 rounded-lg font-bold text-sm">
                        <Play className="h-4 w-4 fill-black" />Watch Now
                      </button>
                    </Link>
                    <button onClick={() => toggleWatchlist(heroMovie.id)} className="flex items-center gap-2 bg-white/20 hover:bg-white/30 text-white transition-colors px-6 py-2.5 rounded-lg font-bold text-sm backdrop-blur-sm">
                      {heroInWatchlist ? <><Check className="h-4 w-4" />In Watchlist</> : <><Plus className="h-4 w-4" />My Watchlist</>}
                    </button>
                  </div>
                </motion.div>
              </div>
            </section>
          ) : null}
        </>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* ── Search + Genre filters ── */}
        <div className="flex flex-col sm:flex-row gap-4 mb-8">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              placeholder="Search by title, director, language, or description..."
              value={rawSearch}
              onChange={(e) => { setRawSearch(e.target.value); setSelectedGenre(null); setSpotlightDirector(null); }}
              className="pl-10 pr-10 bg-muted/50 border-border/60"
              data-testid="input-search"
            />
            {rawSearch && (
              <button onClick={() => setRawSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors" aria-label="Clear search">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          {!isSearching && (
            <div className="flex gap-2 overflow-x-auto pb-1 flex-shrink-0" style={{ scrollbarWidth: "none" }}>
              <button
                onClick={() => { setSelectedGenre(null); setSpotlightDirector(null); }}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex-shrink-0 ${!selectedGenre ? "bg-primary text-primary-foreground" : "bg-muted/50 text-muted-foreground hover:text-foreground"}`}
              >
                All
              </button>
              {genres.map((g) => (
                <button
                  key={g.name}
                  onClick={() => { setSelectedGenre(g.name); setSpotlightDirector(null); }}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex-shrink-0 ${selectedGenre === g.name ? "bg-primary text-primary-foreground" : "bg-muted/50 text-muted-foreground hover:text-foreground"}`}
                  data-testid={`button-genre-${g.name}`}
                >
                  {g.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <AnimatePresence mode="wait">
          {/* ── SEARCH RESULTS ── */}
          {isSearching ? (
            <motion.div key="search" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              <div className="flex items-center justify-between mb-5">
                {searchLoading ? (
                  <p className="text-sm text-muted-foreground">Searching...</p>
                ) : searchResponse ? (
                  <div className="flex items-center gap-3">
                    <h2 className="text-lg font-bold text-foreground">{searchResponse.total} {searchResponse.total === 1 ? "result" : "results"}</h2>
                    <span className="text-sm text-muted-foreground">for <span className="text-foreground font-medium">"{searchResponse.query}"</span></span>
                  </div>
                ) : null}
              </div>
              {searchLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="flex gap-4 items-center">
                      <Skeleton className="h-24 w-16 rounded-lg flex-shrink-0" />
                      <div className="flex-1 space-y-2"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-3 w-1/4" /><Skeleton className="h-3 w-2/3" /></div>
                    </div>
                  ))}
                </div>
              ) : searchResponse?.total === 0 ? (
                <div className="flex flex-col items-center justify-center py-24 text-center">
                  <Film className="h-12 w-12 text-muted-foreground/40 mb-4" />
                  <p className="text-foreground font-semibold mb-1">No films found</p>
                  <p className="text-muted-foreground text-sm">Try searching by title, director, or language like "Ewondo" or "Bekolo"</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {searchResponse?.results.map((movie, i) => (
                    <motion.div key={movie.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04, duration: 0.2 }} className="flex gap-4 items-start p-3 rounded-xl bg-muted/30 hover:bg-muted/50 transition-colors group">
                      <Link href={`/movie/${movie.id}`} className="flex-shrink-0">
                        <div className="relative w-14 h-20 rounded-lg overflow-hidden bg-muted">
                          <img src={movie.posterUrl ?? POSTER_FALLBACK} alt={movie.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" onError={(e) => { (e.target as HTMLImageElement).src = POSTER_FALLBACK; }} />
                        </div>
                      </Link>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                          <Link href={`/movie/${movie.id}`}>
                            <h3 className="font-bold text-foreground hover:text-primary transition-colors text-sm leading-tight cursor-pointer">{movie.title}</h3>
                          </Link>
                          <div className="flex gap-1 flex-wrap flex-shrink-0">
                            {movie.matchedFields.map((f) => (
                              <span key={f} className="text-[10px] font-semibold px-1.5 py-0.5 rounded" style={{ background: `${FIELD_LABELS[f]?.color}22`, color: FIELD_LABELS[f]?.color ?? "#888", border: `1px solid ${FIELD_LABELS[f]?.color}44` }}>
                                {FIELD_LABELS[f]?.label ?? f}
                              </span>
                            ))}
                          </div>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">{movie.director} · {movie.year} · {movie.duration ? `${movie.duration}m · ` : ""}{movie.language}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs font-semibold" style={{ color: "#CE1126" }}>{movie.genre}</span>
                          {movie.rating && <span className="text-xs font-semibold" style={{ color: "#FCD116" }}>★ {movie.rating.toFixed(1)}</span>}
                        </div>
                      </div>
                      <button onClick={() => toggleWatchlist(movie.id)} className={`flex-shrink-0 p-2 rounded-full transition-all duration-200 ${watchlistIds.has(movie.id) ? "text-primary" : "text-muted-foreground hover:text-foreground"}`} title={watchlistIds.has(movie.id) ? "Remove from watchlist" : "Add to watchlist"}>
                        {watchlistIds.has(movie.id) ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                      </button>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>

          ) : selectedGenre ? (
            /* ── GENRE FILTER ── */
            <motion.div key="genre" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <h2 className="text-lg font-bold text-foreground mb-4">
                {loadingMovies ? "Loading..." : `${allMovies.length} film${allMovies.length !== 1 ? "s" : ""} in ${selectedGenre}`}
              </h2>
              {loadingMovies ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
                  {Array.from({ length: 12 }).map((_, i) => <div key={i} className="space-y-2"><Skeleton className="aspect-[2/3] rounded-lg" /><Skeleton className="h-4 w-3/4" /></div>)}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                  {allMovies.map((movie) => (
                    <div key={movie.id} className="group relative" data-testid={`card-movie-${movie.id}`}>
                      <Link href={`/movie/${movie.id}`}>
                        <div className="relative overflow-hidden rounded-lg bg-muted cursor-pointer">
                          <div className="aspect-[2/3]">
                            <img src={movie.posterUrl ?? POSTER_FALLBACK} alt={movie.title} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" onError={(e) => { (e.target as HTMLImageElement).src = POSTER_FALLBACK; }} />
                          </div>
                        </div>
                      </Link>
                      <button onClick={() => toggleWatchlist(movie.id)} className={`absolute top-2 right-2 p-1.5 rounded-full transition-all duration-200 ${watchlistIds.has(movie.id) ? "bg-primary text-primary-foreground" : "bg-black/60 text-white opacity-0 group-hover:opacity-100"}`}>
                        {watchlistIds.has(movie.id) ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                      </button>
                      <div className="mt-2">
                        <Link href={`/movie/${movie.id}`}><h3 className="font-semibold text-sm text-foreground line-clamp-1 hover:text-primary cursor-pointer">{movie.title}</h3></Link>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
                          <span>{movie.year}</span><span>·</span><span className="font-semibold" style={{ color: "#CE1126" }}>{movie.genre}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>

          ) : (
            /* ── DEFAULT: Genre rows + Director Spotlight ── */
            <motion.div key="rows" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {featured.length > 0 && (
                <MovieRow title="Featured" movies={featured} watchlistIds={watchlistIds} onToggleWatchlist={toggleWatchlist} isTogglingWatchlist={addToWatchlist.isPending || removeFromWatchlist.isPending} />
              )}

              {Object.entries(moviesByGenre).map(([genre, movies]) => (
                <div key={genre}>
                  <div className="flex items-center justify-between px-4 sm:px-6 lg:px-8 mb-1 mt-2">
                    <span />
                    <button onClick={() => setSelectedGenre(genre)} className="text-xs text-muted-foreground hover:text-primary transition-colors flex items-center gap-1">
                      See all <ChevronRight className="h-3 w-3" />
                    </button>
                  </div>
                  <MovieRow title={genre} movies={movies} watchlistIds={watchlistIds} onToggleWatchlist={toggleWatchlist} isTogglingWatchlist={addToWatchlist.isPending || removeFromWatchlist.isPending} />
                </div>
              ))}

              {/* ─────────────── Director Spotlight ─────────────── */}
              {spotlightDirectors.length > 0 && (
                <div className="mt-8 mb-2">
                  {/* Section header */}
                  <div className="flex items-center gap-3 px-4 sm:px-6 lg:px-8 mb-4">
                    <User className="h-5 w-5 text-primary flex-shrink-0" />
                    <h2 className="text-xl font-extrabold text-foreground tracking-tight">Director Spotlight</h2>
                    <div className="flex-1 h-px bg-border/60" />
                    <span className="text-xs text-muted-foreground">{spotlightDirectors.length} filmmakers</span>
                  </div>

                  {/* Tricolor accent bar */}
                  <div className="mx-4 sm:mx-6 lg:mx-8 h-0.5 flex rounded-full overflow-hidden mb-5">
                    <div className="flex-1" style={{ background: "#007A5E" }} />
                    <div className="flex-1" style={{ background: "#CE1126" }} />
                    <div className="flex-1" style={{ background: "#FCD116" }} />
                  </div>

                  {/* Director cards — horizontal scroll */}
                  <div className="px-4 sm:px-6 lg:px-8">
                    <div className="flex gap-3 overflow-x-auto pb-3" style={{ scrollbarWidth: "none" }}>
                      {spotlightDirectors.map((director) => (
                        <DirectorCard
                          key={director.name}
                          director={director}
                          isSelected={spotlightDirector === director.name}
                          onClick={() => setSpotlightDirector(spotlightDirector === director.name ? null : director.name)}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Expanded films by selected director */}
                  <AnimatePresence>
                    {spotlightDirector && (
                      <motion.div
                        key={spotlightDirector}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.3 }}
                        className="overflow-hidden mt-4"
                      >
                        {directorMoviesData ? (
                          <div className="px-4 sm:px-6 lg:px-8">
                            <div className="flex items-center gap-2 mb-4">
                              <h3 className="font-bold text-foreground">
                                {directorMoviesData.director}
                              </h3>
                              <span className="text-xs text-muted-foreground">
                                — {directorMoviesData.filmCount} film{directorMoviesData.filmCount !== 1 ? "s" : ""}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                              {directorMoviesData.movies.map((movie, i) => (
                                <motion.div
                                  key={movie.id}
                                  initial={{ opacity: 0, y: 10 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  transition={{ delay: i * 0.06, duration: 0.25 }}
                                  className="group relative"
                                >
                                  <Link href={`/movie/${movie.id}`}>
                                    <div className="relative overflow-hidden rounded-lg bg-muted cursor-pointer">
                                      <div className="aspect-[2/3]">
                                        <img
                                          src={movie.posterUrl ?? POSTER_FALLBACK}
                                          alt={movie.title}
                                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                          onError={(e) => { (e.target as HTMLImageElement).src = POSTER_FALLBACK; }}
                                        />
                                      </div>
                                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                                    </div>
                                  </Link>
                                  <button
                                    onClick={() => toggleWatchlist(movie.id)}
                                    className={`absolute top-2 right-2 p-1.5 rounded-full transition-all duration-200 ${watchlistIds.has(movie.id) ? "bg-primary text-primary-foreground" : "bg-black/60 text-white opacity-0 group-hover:opacity-100"}`}
                                  >
                                    {watchlistIds.has(movie.id) ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                                  </button>
                                  <div className="mt-2">
                                    <Link href={`/movie/${movie.id}`}>
                                      <h4 className="font-semibold text-sm text-foreground line-clamp-1 hover:text-primary cursor-pointer">{movie.title}</h4>
                                    </Link>
                                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
                                      <span>{movie.year}</span>
                                      {movie.rating && <><span>·</span><span style={{ color: "#FCD116" }}>★ {movie.rating.toFixed(1)}</span></>}
                                    </div>
                                    <span className="text-[10px] font-semibold" style={{ color: "#CE1126" }}>{movie.genre}</span>
                                  </div>
                                </motion.div>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="px-4 sm:px-6 lg:px-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                            {Array.from({ length: 4 }).map((_, i) => (
                              <div key={i} className="space-y-2"><Skeleton className="aspect-[2/3] rounded-lg" /><Skeleton className="h-4 w-3/4" /></div>
                            ))}
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
