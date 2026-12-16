import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a New Password — Ibn Taymiyyah" },
      { name: "description", content: "Choose a new password for your account." },
      { property: "og:title", content: "Choose a New Password — Ibn Taymiyyah" },
      { property: "og:description", content: "Choose a new password for your account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPage,
});

function ResetPage() {
  const { user, ready } = useAuth();
  const navigate = useNavigate();
  const [recovery, setRecovery] = useState(false);
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The emailed link carries type=recovery; remember it before the address is cleaned up.
  useEffect(() => {
    if (window.location.hash.includes("type=recovery")) setRecovery(true);
  }, []);

  const allowed = recovery && !!user;

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-xl border border-border bg-card p-8 shadow-soft">
        <h1 className="text-4xl font-semibold">New password</h1>
        {!ready ? (
          <p className="mt-4 text-muted-foreground">Loading…</p>
        ) : !allowed ? (
          <>
            <p className="mt-4">
              This page opens from the link in the password email. The link may have expired.
            </p>
            <Link to="/forgot-password" className="mt-4 inline-block text-primary underline underline-offset-4">
              Send a new link
            </Link>
          </>
        ) : (
          <form
            className="mt-5 space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              setPending(true);
              setError(null);
              const { error: err } = await supabase.auth.updateUser({ password });
              setPending(false);
              if (err) {
                setError(err.message);
                return;
              }
              toast.success("Your password was changed");
              void navigate({ to: "/", replace: true });
            }}
          >
            <label className="block text-sm font-medium">
              New password
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2.5 text-base"
              />
            </label>
            <Button type="submit" disabled={pending} className="h-11 w-full">
              Save new password
            </Button>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
