import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type AuthState = { user: User | null; ready: boolean; recovery: boolean };
const AuthContext = createContext<AuthState>({ user: null, ready: false, recovery: false });

// Read when the page first loads, before the sign-in library clears the address of the password email's link.
const openedFromRecoveryLink =
  typeof window !== "undefined" && window.location.hash.includes("type=recovery");

// The single auth listener for the app: keeps the user and refreshes data on sign-in or sign-out.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ user: null, ready: false, recovery: false });
  const router = useRouter();
  const queryClient = useQueryClient();

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      setState((s) => ({
        user: data.session?.user ?? null,
        ready: true,
        recovery: s.recovery || openedFromRecoveryLink,
      }));
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "TOKEN_REFRESHED") return;
      setState((s) => ({
        user: session?.user ?? null,
        ready: true,
        recovery: s.recovery || openedFromRecoveryLink || event === "PASSWORD_RECOVERY",
      }));
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      void router.invalidate();
      if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  return useContext(AuthContext);
}

/** Whether the signed-in visitor is an admin. Pages use it only to show admin controls; the database enforces it. */
export function useIsAdmin(): { isAdmin: boolean; checking: boolean } {
  const { user, ready } = useAuth();
  const q = useQuery({
    queryKey: ["is-admin", user?.id],
    enabled: !!user,
    queryFn: async () => {
      if (!user) return false;
      const { data, error } = await supabase.rpc("has_role", { _user_id: user.id, _role: "admin" });
      if (error) throw new Error(error.message);
      return data === true;
    },
  });
  return { isAdmin: q.data === true, checking: !ready || (!!user && q.isPending) };
}
