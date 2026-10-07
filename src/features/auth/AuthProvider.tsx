import { useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";
import { readConfig } from "../../lib/config";
import { AuthContext, type AuthState } from "./auth-context";
import { safeReturnPath } from "./return-path";
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthState["status"]>("loading");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true,
      receivedEvent = false;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!alive) return;
      receivedEvent = true;
      setUser(session?.user ?? null);
      setStatus(session ? "signedIn" : "signedOut");
    });
    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!alive || receivedEvent) return;
        setUser(data.session?.user ?? null);
        setStatus(data.session ? "signedIn" : "signedOut");
        if (error)
          setError("Your session could not be restored. Please sign in again.");
      })
      .catch(() => {
        if (alive && !receivedEvent) {
          setStatus("signedOut");
          setError("Your session could not be restored. Please sign in again.");
        }
      });
    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, []);
  async function signIn(next = "/author") {
    if (!readConfig().publishableKey)
      throw new Error("Sign-in is not configured yet.");
    sessionStorage.setItem("tour:returnTo", safeReturnPath(next));
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin + "/auth/callback",
        scopes: "openid email profile",
      },
    });
    if (error)
      throw new Error("Google sign-in could not start. Please try again.");
  }
  async function signOut() {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) throw new Error("Sign-out failed. Please try again.");
    for (const key of Object.keys(sessionStorage))
      if (key.startsWith("tour:")) sessionStorage.removeItem(key);
    setUser(null);
    setStatus("signedOut");
  }
  return (
    <AuthContext value={{ user, status, error, signIn, signOut }}>
      {children}
    </AuthContext>
  );
}
