import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { MovieCard } from "./movie-card";
import { motion } from "framer-motion";

interface Movie {
  id: number;
  title: string;
  description?: string | null;
  genre: string;
  year: number;
  duration?: number | null;
  director?: string | null;
  posterUrl?: string | null;
  backdropUrl?: string | null;
  rating?: number | null;
  featured?: boolean | null;
  language?: string | null;
}

interface MovieRowProps {
  title: string;
  movies: Movie[];
  watchlistIds?: Set<number>;
  onToggleWatchlist?: (movieId: number) => void;
  isTogglingWatchlist?: boolean;
}

export function MovieRow({
  title,
  movies,
  watchlistIds,
  onToggleWatchlist,
  isTogglingWatchlist,
}: MovieRowProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: "left" | "right") => {
    if (!scrollRef.current) return;
    const amount = scrollRef.current.clientWidth * 0.7;
    scrollRef.current.scrollBy({
      left: direction === "right" ? amount : -amount,
      behavior: "smooth",
    });
  };

  if (movies.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="py-4"
    >
      <div className="flex items-center justify-between mb-4 px-4 sm:px-6 lg:px-8">
        <h2 className="text-lg font-bold text-foreground">{title}</h2>
        <div className="flex items-center gap-1">
          <button
            onClick={() => scroll("left")}
            className="p-1.5 rounded-full bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            data-testid={`button-scroll-left-${title}`}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={() => scroll("right")}
            className="p-1.5 rounded-full bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            data-testid={`button-scroll-right-${title}`}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex gap-3 overflow-x-auto scrollbar-hide scroll-smooth px-4 sm:px-6 lg:px-8 pb-2"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {movies.map((movie, index) => (
          <MovieCard
            key={movie.id}
            movie={movie}
            inWatchlist={watchlistIds?.has(movie.id)}
            onToggleWatchlist={onToggleWatchlist}
            isTogglingWatchlist={isTogglingWatchlist}
            className="w-36 sm:w-44"
            index={index}
          />
        ))}
      </div>
    </motion.div>
  );
}
