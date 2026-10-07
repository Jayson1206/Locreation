import { Link, Outlet } from "react-router-dom";
export function App() {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="app-header">
        <Link className="brand" to="/">
          Educational tours
          <span className="brand-dot" aria-hidden="true" />
        </Link>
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
      <h1>
        Turn a place into
        <br />a learning experience.
      </h1>
      <p>
        Create an educational tour with checkpoints, photos and activities.
        Share a link and let learners find their own way.
      </p>
      <Link className="button" to="/author">
        Create a tour
      </Link>
      <p className="muted">
        Have a tour link? Open it to start exploring. No sign-in needed.
      </p>
    </div>
  );
}
