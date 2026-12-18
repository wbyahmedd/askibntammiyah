import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/forgot-password")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Forgot Password — Ibn Taymiyyah" },
      { name: "description", content: "Get a link by email to choose a new password." },
      { property: "og:title", content: "Forgot Password — Ibn Taymiyyah" },
      { property: "og:description", content: "Get a link by email to choose a new password." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ForgotPage,
});

function ForgotPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-xl border border-border bg-card p-8 shadow-soft">
        <h1 className="text-4xl font-semibold">Forgot password</h1>
        {sent ? (
          <p role="status" className="mt-4">
            If an account exists for {email}, a link to choose a new password is on its way.
          </p>
        ) : (
          <form
            className="mt-5 space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              setPending(true);
              setError(null);
              const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
                redirectTo: `${window.location.origin}/reset-password`,
              });
              setPending(false);
              if (err) setError("The email could not be sent. Please try again.");
              else setSent(true);
            }}
          >
            <label className="block text-sm font-medium">
              Email
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2.5 text-base"
              />
            </label>
            <Button type="submit" disabled={pending} className="h-11 w-full">
              Send reset link
            </Button>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </form>
        )}
        <Link to="/auth" className="mt-5 inline-block text-sm text-primary underline underline-offset-4">
          Back to sign in
        </Link>
      </div>
    </div>
  );
}
