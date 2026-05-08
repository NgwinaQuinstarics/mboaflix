import { Link, useLocation } from "wouter";
import { useUser, useClerk, Show } from "@clerk/react";
import { Film, Bookmark, Sparkles, LogOut, Menu, X, Moon, Sun } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useTheme } from "@/hooks/use-theme";

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();
  const { user } = useUser();
  const { signOut } = useClerk();
  const [menuOpen, setMenuOpen] = useState(false);
  const { theme, toggle } = useTheme();

  const navLinks = [
    { href: "/browse", label: "Browse", icon: Film },
    { href: "/watchlist", label: "Watchlist", icon: Bookmark },
    { href: "/recommendations", label: "For You", icon: Sparkles },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="fixed top-0 left-0 right-0 z-50 bg-gradient-to-b from-background/98 to-transparent backdrop-blur-sm border-b border-border/40">
        {/* Cameroon tricolor stripe */}
        <div className="h-[3px] flex">
          <div className="flex-1" style={{ background: "#007A5E" }} />
          <div className="flex-1" style={{ background: "#CE1126" }} />
          <div className="flex-1" style={{ background: "#FCD116" }} />
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link href="/browse" className="flex items-center gap-2">
              <img src="/logo.svg" alt="Mboaflix" className="h-8 w-auto" />
            </Link>

            <nav className="hidden md:flex items-center gap-1">
              {navLinks.map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href}>
                  <span
                    className={cn(
                      "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors",
                      location === href
                        ? "bg-primary/15 text-primary"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                    )}
                    data-testid={`nav-${label.toLowerCase().replace(" ", "-")}`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </span>
                </Link>
              ))}
            </nav>

            <div className="hidden md:flex items-center gap-3">
              {/* Dark / Light mode toggle */}
              <button
                onClick={toggle}
                className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                title={theme === "dark" ? "Light mode" : "Dark mode"}
                data-testid="button-theme-toggle"
              >
                {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              <Show when="signed-in">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    {user?.imageUrl && (
                      <img
                        src={user.imageUrl}
                        alt={user.firstName ?? "User"}
                        className="h-8 w-8 rounded-full border border-border object-cover"
                        data-testid="user-avatar"
                      />
                    )}
                    <span className="text-sm font-medium text-foreground" data-testid="text-username">
                      {user?.firstName ?? user?.emailAddresses?.[0]?.emailAddress?.split("@")[0]}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => signOut()}
                    className="text-muted-foreground hover:text-foreground gap-2"
                    data-testid="button-sign-out"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </Button>
                </div>
              </Show>
            </div>

            <div className="flex items-center gap-2 md:hidden">
              {/* Theme toggle visible on mobile too */}
              <button
                onClick={toggle}
                className="p-2 rounded-lg text-muted-foreground hover:text-foreground transition-colors"
                aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              >
                {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <button
                className="text-muted-foreground hover:text-foreground"
                onClick={() => setMenuOpen(!menuOpen)}
                data-testid="button-menu-toggle"
              >
                {menuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
            </div>
          </div>
        </div>

        {menuOpen && (
          <div className="md:hidden bg-background/95 border-t border-border/40 px-4 pb-4">
            <nav className="flex flex-col gap-1 pt-2">
              {navLinks.map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href} onClick={() => setMenuOpen(false)}>
                  <span
                    className={cn(
                      "flex items-center gap-2 px-4 py-3 rounded-lg text-sm font-medium transition-colors",
                      location === href
                        ? "bg-primary/15 text-primary"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </span>
                </Link>
              ))}
              <button
                onClick={() => signOut()}
                className="flex items-center gap-2 px-4 py-3 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground transition-colors text-left"
                data-testid="button-sign-out-mobile"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </nav>
          </div>
        )}
      </header>

      <main className="pt-16">
        {children}
      </main>
    </div>
  );
}
