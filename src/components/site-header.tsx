import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Menu } from "lucide-react";
import { useState } from "react";
import { BrandMark } from "@/components/brand-mark";
import { useAuth, useIsAdmin } from "@/components/auth-provider";
import { assetUrl } from "@/lib/site-settings";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";

const NAV = [
  { to: "/ask", label: "Ask" },
  { to: "/library", label: "Library" },
  { to: "/search", label: "Quotations" },
  { to: "/topics", label: "Topics" },
  { to: "/verify", label: "Verify" },
  { to: "/compare", label: "Compare" },
  { to: "/history", label: "History" },
] as const;

export function SiteHeader({ logo }: { logo: string | null }) {
  const { user, ready } = useAuth();
  const { isAdmin } = useIsAdmin();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    setOpen(false);
    void navigate({ to: "/", replace: true });
  }

  const account = !ready ? null : user ? (
    <Button variant="outline" size="sm" onClick={signOut}>
      Sign out
    </Button>
  ) : (
    <Button asChild size="sm">
      <Link to="/auth" onClick={() => setOpen(false)}>
        Sign in
      </Link>
    </Button>
  );

  return (
    <header className="no-print sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
        <Link to="/" className="flex min-w-0 items-center gap-2 text-primary">
          {logo ? (
            <img src={assetUrl(logo)} alt="" width={32} height={32} className="size-8 shrink-0 rounded object-contain" />
          ) : (
            <BrandMark className="size-7 shrink-0 text-gold" />
          )}
          <span className="truncate font-display text-xl font-semibold tracking-wide">
            IBN TAYMIYYAH
          </span>
        </Link>
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className="rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              activeProps={{ className: "bg-accent text-foreground" }}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {isAdmin && (
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link to="/admin">Admin</Link>
            </Button>
          )}
          {account}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72">
              <SheetTitle className="font-display text-xl">Menu</SheetTitle>
              <nav className="mt-4 flex flex-col gap-1" aria-label="Mobile">
                {NAV.map((n) => (
                  <Link
                    key={n.to}
                    to={n.to}
                    onClick={() => setOpen(false)}
                    className="rounded-md px-3 py-2.5 text-base font-medium hover:bg-accent"
                    activeProps={{ className: "bg-accent" }}
                  >
                    {n.label}
                  </Link>
                ))}
              </nav>
              {isAdmin && (
                <Link
                  to="/admin"
                  onClick={() => setOpen(false)}
                  className="mt-1 block rounded-md px-3 py-2.5 text-base font-medium hover:bg-accent"
                >
                  Admin panel
                </Link>
              )}
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="no-print mt-16 border-t border-border bg-parchment">
      <div className="mx-auto max-w-6xl px-4 py-8 text-sm text-muted-foreground">
        <p className="font-display text-lg text-foreground">Ibn Taymiyyah · ابن تيمية</p>
        <p className="mt-2 max-w-3xl">
          Arabic quotations and references on this site are taken from digitized printed editions
          and shown as stored; translations and explanations are produced by an AI assistant and
          are not Ibn Taymiyyah's words. Check important citations against the printed edition
          before relying on them. Texts: OpenITI corpus, from al-Maktaba al-Shamela editions.
        </p>
      </div>
    </footer>
  );
}
