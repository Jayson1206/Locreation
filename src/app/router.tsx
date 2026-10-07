import { createBrowserRouter } from "react-router-dom";
import { App, Landing } from "./App";
import { SignInPage } from "../features/auth/SignInPage";
import { AuthCallback } from "../features/auth/AuthCallback";
import { RequireAuthor } from "../features/auth/RequireAuthor";
import { Dashboard } from "../features/tours/Dashboard";
import { TourEditor } from "../features/editor/TourEditor";
import { PreviewPage } from "../features/editor/PreviewPage";
import { PublicTourPage } from "../features/viewer/PublicTourPage";
export const router = createBrowserRouter([
  {
    element: <App />,
    children: [
      { path: "/", element: <Landing /> },
      { path: "/sign-in", element: <SignInPage /> },
      { path: "/auth/callback", element: <AuthCallback /> },
      {
        element: <RequireAuthor />,
        children: [
          { path: "/author", element: <Dashboard /> },
          { path: "/author/tours/:tourId", element: <TourEditor /> },
          { path: "/author/tours/:tourId/preview", element: <PreviewPage /> },
        ],
      },
      { path: "/t/:shareId", element: <PublicTourPage /> },
      {
        path: "*",
        element: (
          <section className="page">
            <h1>Page not found</h1>
            <p>Check the link and try again.</p>
          </section>
        ),
      },
    ],
  },
]);
