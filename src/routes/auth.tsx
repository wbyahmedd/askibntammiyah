import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Sign In — Ibn Taymiyyah" },
      { name: "description", content: "Sign in to save your conversations and research history." },
      { property: "og:title", content: "Sign In — Ibn Taymiyyah" },
      { property: "og:description", content: "Save your conversations and research history." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function GoogleLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" style={{ width: 18, height: 18 }}>
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function AuthPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  // Shown when an account is waiting for its confirmation link, so the email can be sent again.
  const [canResend, setCanResend] = useState(false);

  // A confirmation link that has expired or was already used comes back here with an error.
  useEffect(() => {
    const hash = window.location.hash;
    if (!hash.includes("error")) return;
    setError(
      hash.includes("otp_expired")
        ? "That confirmation link has expired or was already used. Enter your email below and send a new one."
        : "The confirmation link did not work. Enter your email below and send a new one.",
    );
    setCanResend(true);
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  async function resend() {
    const address = email.trim();
    if (!address) {
      setError("Enter your email address first.");
      return;
    }
    setError(null);
    setNotice(null);
    setPending(true);
    const { error: err } = await supabase.auth.resend({
      type: "signup",
      email: address,
      options: { emailRedirectTo: `${window.location.origin}/auth` },
    });
    setPending(false);
    if (err) {
      setError(
        err.status === 429
          ? "Please wait a minute before asking for another email."
          : "The email could not be sent. Please try again.",
      );
      return;
    }
    setNotice(
      `If ${address} is waiting to be confirmed, a new link is on its way. Check the spam folder too.`,
    );
  }

  async function withEmail(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setPending(true);
    if (mode === "in") {
      const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (err) {
        const unconfirmed = err.message.toLowerCase().includes("confirm");
        setCanResend(unconfirmed);
        setError(
          unconfirmed
            ? "Please confirm your email first: open the link we sent you."
            : "The email or password is not correct. If you joined with Google, use Continue with Google, or choose Forgot password to set a password for this email.",
        );
        setPending(false);
        return;
      }
      void navigate({ to: "/", replace: true });
      return;
    }
    const { data, error: err } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: `${window.location.origin}/auth` },
    });
    setPending(false);
    if (err) {
      setError(err.message);
      return;
    }
    // An address that already has an account comes back with no sign-in methods and no email is sent.
    if (data.user && (data.user.identities ?? []).length === 0) {
      setError(
        "An account with this email already exists. Sign in instead, use Continue with Google, or choose Forgot password to set a password.",
      );
      setMode("in");
      setPassword("");
      return;
    }
    if (!data.session) {
      setNotice(
        `We sent a confirmation link to ${email.trim()}. Open it to finish creating your account. Check the spam folder if it is not in your inbox.`,
      );
      setCanResend(true);
      setMode("in");
      setPassword("");
      return;
    }
    void navigate({ to: "/", replace: true });
  }

  useEffect(() => {
    if (user) void navigate({ to: "/", replace: true });
  }, [user, navigate]);

  async function signIn(provider: "google" | "lovable") {
    setError(null);
    setPending(true);
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      setError("Sign-in did not complete. Please try again.");
      setPending(false);
      return;
    }
    if (result.redirected) return;
    void navigate({ to: "/", replace: true });
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-xl border border-border bg-card p-8 text-center shadow-soft">
        <BrandMark className="mx-auto size-12 text-gold" />
        <h1 className="mt-4 text-4xl font-semibold">{mode === "in" ? "Sign in" : "Create account"}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Signing in is optional. It saves your conversations and research history.
        </p>
        <form onSubmit={withEmail} className="mt-6 space-y-3 text-start">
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
          <label className="block text-sm font-medium">
            Password
            <input
              type="password"
              required
              minLength={8}
              autoComplete={mode === "in" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2.5 text-base"
            />
          </label>
          <Button type="submit" disabled={pending} className="h-11 w-full">
            {mode === "in" ? "Sign in with email" : "Create account"}
          </Button>
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <button
              type="button"
              className="text-primary underline underline-offset-4"
              onClick={() => {
                setMode(mode === "in" ? "up" : "in");
                setError(null);
                setNotice(null);
              }}
            >
              {mode === "in" ? "Create an account" : "I already have an account"}
            </button>
            <Link to="/forgot-password" className="text-primary underline underline-offset-4">
              Forgot password?
            </Link>
          </div>
        </form>
        {notice && (
          <p role="status" className="mt-4 rounded-md border border-gold bg-gold-soft/50 p-3 text-sm">
            {notice}
          </p>
        )}
        {canResend && (
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => void resend()}
            className="mt-3 h-11 w-full"
          >
            Send the confirmation email again
          </Button>
        )}
        <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          or
          <span className="h-px flex-1 bg-border" />
        </div>
        <div className="space-y-3">
          <Button
            type="button"
            disabled={pending}
            onClick={() => void signIn("google")}
            className="h-11 w-full gap-2.5 border px-3 font-medium shadow-none"
            style={{ backgroundColor: "#FFFFFF", borderColor: "#747775", color: "#1F1F1F", fontSize: 14 }}
          >
            <GoogleLogo />
            Continue with Google
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => void signIn("lovable")}
            className="h-11 w-full gap-2.5"
            style={{ fontSize: 14 }}
          >
            <LovableMark className="size-[18px]" />
            Continue with Lovable
          </Button>
        </div>
        {error && (
          <p role="alert" className="mt-4 text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
