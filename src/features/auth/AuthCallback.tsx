import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { safeReturnPath } from "./return-path";
// The same code must not be exchanged twice during React StrictMode's effect replay.
const exchanges = new Map<string, Promise<{ error: unknown }>>();
export function AuthCallback() {
  const { search } = useLocation(),
    navigate = useNavigate();
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(search),
      code = params.get("code");
    // Remove sensitive auth parameters from browser history immediately.
    window.history.replaceState(
      window.history.state,
      "",
      window.location.pathname,
    );
    if (params.has("error") || !code) {
      Promise.resolve().then(() => {
        if (active)
          setMessage(
            params.get("error") === "access_denied"
              ? "Google sign-in was cancelled. You can try again."
              : "Sign-in could not be completed. Please try again.",
          );
      });
      return () => {
        active = false;
      };
    }
    let exchange = exchanges.get(code);
    if (!exchange) {
      exchange = supabase.auth.exchangeCodeForSession(code);
      exchanges.set(code, exchange);
    }
    void exchange
      .then(({ error }) => {
        if (!active) return;
        if (error) {
          setMessage("Sign-in could not be completed. Please try again.");
          return;
        }
        const next = safeReturnPath(sessionStorage.getItem("tour:returnTo"));
        sessionStorage.removeItem("tour:returnTo");
        navigate(next, { replace: true });
      })
      .catch(() => {
        if (active)
          setMessage("Sign-in could not be completed. Please try again.");
      });
    return () => {
      active = false;
    };
  }, [search, navigate]);
  return (
    <section className="page narrow">
      <h1>Signing you in</h1>
      {message ? (
        <>
          <p role="alert" className="error">
            {message}
          </p>
          <Link to="/sign-in">Try signing in again</Link>
        </>
      ) : (
        <p role="status">Completing Google sign-in…</p>
      )}
    </section>
  );
}
