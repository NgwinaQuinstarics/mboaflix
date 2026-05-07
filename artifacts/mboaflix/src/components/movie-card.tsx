import { Link } from "wouter";
import { Star, Clock, Plus, Check } from "lucide-react";
import { cn } from "@/lib/utils";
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

interface MovieCardProps {
  movie: Movie;
  inWatchlist?: boolean;
  onToggleWatchlist?: (movieId: number) => void;
  isTogglingWatchlist?: boolean;
  className?: string;
  index?: number;
}

export function MovieCard({
  movie,
  inWatchlist,
  onToggleWatchlist,
  isTogglingWatchlist,
  className,
  index = 0,
}: MovieCardProps) {
  const fallbackUrl = `https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=400&q=80`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.05 }}
      className={cn("group relative flex-shrink-0", className)}
      data-testid={`card-movie-${movie.id}`}
    >
      <Link href={`/movie/${movie.id}`}>
        <div className="relative overflow-hidden rounded-lg bg-muted cursor-pointer">
          <div className="aspect-[2/3]">
            <img
              src={movie.posterUrl ?? fallbackUrl}
              alt={movie.title}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              onError={(e) => {
                (e.target as HTMLImageElement).src = fallbackUrl;
              }}
              data-testid={`img-movie-${movie.id}`}
            />
          </div>

          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

          <div className="absolute bottom-0 left-0 right-0 p-3 translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
            <div className="flex items-center gap-2 text-xs text-white/80 mb-1">
              {movie.rating && (
                <span className="flex items-center gap-1">
                  <Star className="h-3 w-3" style={{ fill: "#FCD116", color: "#FCD116" }} />
                  <span style={{ color: "#FCD116" }}>{movie.rating.toFixed(1)}</span>
                </span>
              )}
              {movie.duration && (
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {movie.duration}m
                </span>
              )}
            </div>
          </div>

          {movie.featured && (
            <div className="absolute top-2 left-2">
              <span className="text-xs font-bold px-2 py-0.5 rounded" style={{ background: "#007A5E", color: "#fff" }}>
                Featured
              </span>
            </div>
          )}
        </div>
      </Link>

      {onToggleWatchlist && (
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleWatchlist(movie.id);
          }}
          disabled={isTogglingWatchlist}
          className={cn(
            "absolute top-2 right-2 p-1.5 rounded-full transition-all duration-200",
            inWatchlist
              ? "bg-primary text-primary-foreground"
              : "bg-black/60 text-white opacity-0 group-hover:opacity-100 hover:bg-black/80"
          )}
          data-testid={`button-watchlist-${movie.id}`}
        >
          {inWatchlist ? (
            <Check className="h-3.5 w-3.5" />
          ) : (
            <Plus className="h-3.5 w-3.5" />
          )}
        </button>
      )}

      <div className="mt-2 px-0.5">
        <Link href={`/movie/${movie.id}`}>
          <h3
            className="font-semibold text-sm text-foreground line-clamp-1 hover:text-primary transition-colors cursor-pointer"
            data-testid={`text-title-${movie.id}`}
          >
            {movie.title}
          </h3>
        </Link>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-xs text-muted-foreground">{movie.year}</span>
          <span className="text-xs text-muted-foreground">·</span>
          <span className="text-xs font-semibold" style={{ color: "#CE1126" }}>{movie.genre}</span>
        </div>
      </div>
    </motion.div>
  );
}
