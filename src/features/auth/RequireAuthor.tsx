import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./auth-context";
export function RequireAuthor() {
  const auth = useAuth(),
    location = useLocation();
  if (auth.status === "loading")
    return (
      <section className="page" role="status">
        Checking your sign-in…
      </section>
    );
  return auth.user ? (
    <Outlet />
  ) : (
    <Navigate
      to={"/sign-in?next=" + encodeURIComponent(location.pathname)}
      replace
    />
  );
}
