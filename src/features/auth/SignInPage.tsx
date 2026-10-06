import { useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { useAuth } from "./auth-context";
import { safeReturnPath } from "./return-path";
export function SignInPage() {
  const auth = useAuth(),
    [params] = useSearchParams(),
    next = safeReturnPath(params.get("next"));
  const [error, setError] = useState<string | null>(null),
    [busy, setBusy] = useState(false);
  if (auth.status === "signedIn") return <Navigate to={next} replace />;
  return (
    <section className="page narrow">
      <p className="eyebrow">For tour authors</p>
      <h1>A place for your tours</h1>
      <p>
        Sign in to create, save and publish educational tours. Learners can open
        your published link without an account.
      </p>
      {(error || auth.error) && (
        <p role="alert" className="error">
          {error || auth.error}
        </p>
      )}
      <button
        className="primary"
        disabled={busy || auth.status === "loading"}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            await auth.signIn(next);
          } catch (e) {
            setError(e instanceof Error ? e.message : "Sign-in failed.");
            setBusy(false);
          }
        }}
      >
        {busy ? "Opening Google…" : "Continue with Google"}
      </button>
      <p className="muted">Your drafts stay private until you publish.</p>
    </section>
  );
}
