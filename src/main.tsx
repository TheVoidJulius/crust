import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createHashRouter, Navigate, RouterProvider } from "react-router";
import { App } from "./app/App";
import { migrateStorage } from "./app/storage";
import { loadHandle, savedHandle } from "./app/store";
import { setupTheme } from "./app/theme";
import { registerOffline } from "./app/offline";
import { setupLang, useLang } from "./i18n";
import { Climb } from "./pages/Climb";
import { Compare } from "./pages/Compare";
import { ContestMode } from "./pages/ContestMode";
import { Contests } from "./pages/Contests";
import { Learn } from "./pages/Learn";
import { Paths } from "./pages/Paths";
import { Practice } from "./pages/Practice";
import { Upsolve } from "./pages/Upsolve";
import { Review } from "./pages/Review";
import { Drill } from "./pages/Drill";
import { Plan } from "./pages/Plan";
import { Friends } from "./pages/Friends";
import "./styles.css";

migrateStorage();
setupTheme();
registerOffline();

// Old links used #practice; the router uses #/practice.
const oldTab = location.hash.match(/^#(climb|practice|contests|learn)$/)?.[1];
if (oldTab) history.replaceState(null, "", `#/${oldTab === "climb" ? "" : oldTab}`);

const router = createHashRouter([
  {
    path: "/",
    element: <App />,
    children: [
      { index: true, element: <Climb /> },
      { path: "practice", element: <Practice /> },
      { path: "upsolve", element: <Upsolve /> },
      { path: "review", element: <Review /> },
      { path: "drill", element: <Drill /> },
      { path: "plan", element: <Plan /> },
      { path: "friends", element: <Friends /> },
      { path: "compare", element: <Compare /> },
      { path: "compare/:a/:b", element: <Compare /> },
      { path: "paths", element: <Paths /> },
      { path: "paths/:pathId", element: <Paths /> },
      { path: "contests", element: <Contests /> },
      { path: "learn", element: <Learn /> },
      { path: "contest/:contestId", element: <ContestMode /> },
      {
        // The editor is big, so it loads only when a problem is opened.
        path: "problem/:contestId/:index",
        lazy: async () => ({ Component: (await import("./pages/Workspace")).Workspace }),
      },
      { path: "*", element: <Navigate to="/" replace /> },
    ],
  },
]);

const handle = savedHandle();
if (handle) loadHandle(handle);

/** Changing language redraws the whole app, so no text is left in the old language. */
function Root() {
  const lang = useLang();
  return <RouterProvider key={lang} router={router} />;
}

void setupLang().finally(() =>
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <Root />
    </StrictMode>,
  ),
);
