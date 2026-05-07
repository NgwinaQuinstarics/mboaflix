import { Link } from "wouter";
import { motion } from "framer-motion";
import { Play, Star, Film, Users, Globe, ChevronRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useGetFeaturedMovies, useListMovies, useListGenres, useGetMovieStats } from "@workspace/api-client-react";

const HERO_BG = "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=1400&q=80";

const SAMPLE_POSTERS = [
  "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=300&q=80",
  "https://images.unsplash.com/photo-1598899134739-24c46f58b8c0?w=300&q=80",
  "https://images.unsplash.com/photo-1616530940355-351fabd9524b?w=300&q=80",
  "https://images.unsplash.com/photo-1594908900066-3f47337549d8?w=300&q=80",
  "https://images.unsplash.com/photo-1560109947-543149eceb16?w=300&q=80",
  "https://images.unsplash.com/photo-1574267432553-4b4628081c31?w=300&q=80",
];

export default function LandingPage() {
  const { data: featuredMovies = [] } = useGetFeaturedMovies();
  const { data: allMovies = [] } = useListMovies();
  const { data: genres = [] } = useListGenres();
  const { data: stats } = useGetMovieStats();

  const heroMovie = featuredMovies[0];

  const displayPosters = allMovies.length > 0
    ? allMovies.slice(0, 6).map((m) => m.posterUrl ?? SAMPLE_POSTERS[0])
    : SAMPLE_POSTERS;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="fixed top-0 left-0 right-0 z-50">
        {/* Cameroon tricolor stripe */}
        <div className="h-[3px] flex">
          <div className="flex-1" style={{ background: "#007A5E" }} />
          <div className="flex-1" style={{ background: "#CE1126" }} />
          <div className="flex-1" style={{ background: "#FCD116" }} />
        </div>
        <div className="px-4 sm:px-8 py-4 flex items-center justify-between bg-gradient-to-b from-background/90 to-transparent backdrop-blur-sm">
        <img src="/logo.svg" alt="Mboaflix" className="h-9 w-auto" />
        <div className="flex items-center gap-3">
          <Link href="/sign-in">
            <Button variant="ghost" className="text-foreground" data-testid="link-sign-in">
              Sign in
            </Button>
          </Link>
          <Link href="/sign-up">
            <Button className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold" data-testid="link-sign-up">
              Get Started
            </Button>
          </Link>
        </div>
        </div>
      </header>

      <section className="relative min-h-[90vh] flex items-center overflow-hidden">
        <div className="absolute inset-0">
          <img
            src={heroMovie?.backdropUrl ?? heroMovie?.posterUrl ?? HERO_BG}
            alt="Hero backdrop"
            className="w-full h-full object-cover"
            onError={(e) => { (e.target as HTMLImageElement).src = HERO_BG; }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-background via-background/80 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-background/30" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-8 pt-20">
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="max-w-xl"
          >
            <div className="flex items-center gap-2 mb-4">
              <span className="text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider border" style={{ background: "rgba(0,122,94,0.2)", color: "#00C27A", borderColor: "rgba(0,122,94,0.4)" }}>
                Cameroon's #1 Cinema
              </span>
            </div>

            <h1 className="text-5xl sm:text-6xl font-extrabold text-foreground leading-tight mb-4">
              Discover Cameroonian
              <span className="text-primary"> Cinema</span>
            </h1>

            <p className="text-lg text-muted-foreground mb-8 leading-relaxed">
              Stream the best films from Cameroon — from gripping dramas to vibrant comedies. 
              AI-powered recommendations that understand your taste.
            </p>

            <div className="flex items-center gap-4 flex-wrap">
              <Link href="/sign-up">
                <Button
                  size="lg"
                  className="bg-primary hover:bg-primary/90 text-primary-foreground gap-2 text-base font-bold px-8"
                  data-testid="button-start-watching"
                >
                  <Play className="h-5 w-5 fill-current" />
                  Start Watching
                </Button>
              </Link>
              {heroMovie && (
                <Link href="/sign-in">
                  <Button
                    size="lg"
                    variant="outline"
                    className="gap-2 text-base border-border/60"
                    data-testid="button-browse"
                  >
                    Browse All Films
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </Link>
              )}
            </div>

            {stats && (
              <div className="flex items-center gap-6 mt-10">
                <div className="text-center">
                  <div className="text-2xl font-bold text-foreground">{stats.totalMovies}+</div>
                  <div className="text-xs text-muted-foreground uppercase tracking-wide">Movies</div>
                </div>
                <div className="w-px h-8 bg-border" />
                <div className="text-center">
                  <div className="text-2xl font-bold text-foreground">{stats.totalGenres}</div>
                  <div className="text-xs text-muted-foreground uppercase tracking-wide">Genres</div>
                </div>
                <div className="w-px h-8 bg-border" />
                <div className="text-center">
                  <div className="text-2xl font-bold text-foreground">{stats.featuredCount}</div>
                  <div className="text-xs text-muted-foreground uppercase tracking-wide">Featured</div>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      </section>

      <section className="py-20 bg-card/30 border-y border-border/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {[
              { icon: Film, label: "Cameroonian Films", value: `${stats?.totalMovies ?? 0}+` },
              { icon: Star, label: "Curated Quality", value: "Top Rated" },
              { icon: Sparkles, label: "AI Powered", value: "Smart Picks" },
              { icon: Globe, label: "Languages", value: stats?.languages?.join(" & ") ?? "Multiple" },
            ].map(({ icon: Icon, label, value }) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5 }}
                className="flex flex-col items-center text-center gap-3"
              >
                <div className="p-4 rounded-2xl bg-primary/10 border border-primary/20">
                  <Icon className="h-6 w-6 text-primary" />
                </div>
                <div className="font-bold text-foreground text-lg">{value}</div>
                <div className="text-sm text-muted-foreground">{label}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 max-w-7xl mx-auto px-4 sm:px-8">
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="mb-10"
        >
          <h2 className="text-3xl font-bold text-foreground mb-2">Featured Films</h2>
          <p className="text-muted-foreground">Handpicked selections from Cameroon's finest storytellers</p>
        </motion.div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
          {displayPosters.map((src, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.05, duration: 0.4 }}
              className="group relative overflow-hidden rounded-lg bg-muted aspect-[2/3]"
            >
              <img
                src={src}
                alt={allMovies[i]?.title ?? `Film ${i + 1}`}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                onError={(e) => { (e.target as HTMLImageElement).src = SAMPLE_POSTERS[i % SAMPLE_POSTERS.length]; }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              {allMovies[i] && (
                <div className="absolute bottom-0 left-0 right-0 p-3 translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
                  <div className="text-white font-semibold text-xs line-clamp-2">{allMovies[i].title}</div>
                </div>
              )}
            </motion.div>
          ))}
        </div>
      </section>

      {genres.length > 0 && (
        <section className="py-16 bg-muted/20 border-y border-border/40">
          <div className="max-w-7xl mx-auto px-4 sm:px-8">
            <h2 className="text-2xl font-bold text-foreground mb-8">Browse by Genre</h2>
            <div className="flex flex-wrap gap-3">
              {genres.map((genre) => (
                <Link key={genre.name} href="/sign-up">
                  <motion.span
                    whileHover={{ scale: 1.05 }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-card border border-border hover:border-primary/50 hover:bg-primary/10 text-sm font-medium text-foreground transition-all duration-200 cursor-pointer"
                  >
                    {genre.name}
                    <span className="text-xs text-muted-foreground">({genre.count})</span>
                  </motion.span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="py-24 max-w-7xl mx-auto px-4 sm:px-8">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <div className="inline-flex items-center gap-2 bg-primary/10 text-primary text-xs font-bold px-3 py-1.5 rounded-full border border-primary/30 mb-6">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Powered Discovery
            </div>
            <h2 className="text-4xl font-extrabold text-foreground mb-4">
              Cinema that knows
              <br />
              <span className="text-primary">your taste</span>
            </h2>
            <p className="text-muted-foreground text-lg mb-8 leading-relaxed">
              Describe your mood in plain language — "something funny from the 90s" or "a heartfelt drama about family" — 
              and our AI surfaces the perfect Cameroonian film for you.
            </p>
            <Link href="/sign-up">
              <Button
                size="lg"
                className="bg-primary hover:bg-primary/90 text-primary-foreground gap-2"
                data-testid="button-try-ai"
              >
                <Sparkles className="h-4 w-4" />
                Try AI Recommendations
              </Button>
            </Link>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="relative"
          >
            <div className="bg-card border border-border rounded-2xl p-6 shadow-2xl">
              <div className="flex items-center gap-3 mb-4">
                <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center">
                  <Sparkles className="h-4 w-4 text-primary" />
                </div>
                <span className="font-semibold text-foreground text-sm">Mboaflix AI</span>
              </div>
              <div className="space-y-3">
                <div className="bg-muted/50 rounded-xl p-3 text-sm text-muted-foreground">
                  "I want something funny and light-hearted, maybe from the 2010s"
                </div>
                <div className="space-y-2">
                  {["Drama", "Comedy", "Romance"].map((genre, i) => (
                    <div key={genre} className="flex items-center gap-3 bg-muted/30 rounded-lg p-3">
                      <div className="w-8 h-10 bg-primary/20 rounded flex-shrink-0" />
                      <div>
                        <div className="text-sm font-medium text-foreground">Recommended Film {i + 1}</div>
                        <div className="text-xs text-muted-foreground">{genre} · Perfect match for your mood</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="py-16 bg-gradient-to-b from-primary/10 to-background border-t border-primary/20">
        <div className="max-w-2xl mx-auto px-4 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-4xl font-extrabold text-foreground mb-4">
              Cameroon's stories deserve
              <br />
              <span className="text-primary">to be seen</span>
            </h2>
            <p className="text-muted-foreground text-lg mb-8">
              Join thousands of cinephiles celebrating the richness of Cameroonian culture through film.
            </p>
            <Link href="/sign-up">
              <Button
                size="lg"
                className="bg-primary hover:bg-primary/90 text-primary-foreground px-10 text-base font-bold"
                data-testid="button-join"
              >
                Join Mboaflix Free
              </Button>
            </Link>
          </motion.div>
        </div>
      </section>

      <footer className="border-t border-border/40 py-8 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <img src="/logo.svg" alt="Mboaflix" className="h-7 w-auto opacity-70" />
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Celebrating Cameroonian Cinema</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
