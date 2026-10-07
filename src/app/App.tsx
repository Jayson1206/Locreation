import { Link, Outlet } from "react-router-dom";
import { useAuth } from "../features/auth/auth-context";
export function App() {
  const { user, status } = useAuth();
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="app-header">
        <Link className="brand" to="/">
          <svg
            className="brand-mark"
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <circle cx="6" cy="6" r="2" />
            <path d="M8 6h9a4 4 0 0 1 0 8h-6a4 4 0 0 0 0 8h9" />
            <circle cx="22" cy="22" r="2" />
          </svg>
          Educational tours
        </Link>
        {status === "signedIn" && user && (
          <p className="signed-in-account">
            <span>Signed in as</span>
            <strong>{user.email || "Google account"}</strong>
          </p>
        )}
        <Link className="header-action" to="/author">
          My tours
        </Link>
      </header>
      <main id="main">
        <Outlet />
      </main>
      <footer className="app-footer">Explore at your own pace.</footer>
    </>
  );
}
export function Landing() {
  return (
    <div className="welcome">
      <div className="welcome-copy">
        <h1>
          Turn a place into
          <br />a{" "}
          <span className="welcome-highlight">learning experience.</span>
        </h1>
        <p>
          Create an educational tour with checkpoints, photos and activities.
          Share a link and let learners find their own way.
        </p>
      </div>
      <div className="welcome-actions">
        <Link className="button primary" to="/author">
          Create a tour
        </Link>
      </div>
      <p className="muted welcome-note">
        Have a tour link? Open it to start exploring. No sign-in needed.
      </p>
    </div>
  );
}
