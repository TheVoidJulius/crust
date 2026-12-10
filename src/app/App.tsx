import { useEffect } from "react";
import { Link, NavLink, Outlet, useLocation, useMatch } from "react-router";
import { Ladder, useAccent } from "../components/Ladder";
import { toggleTheme, useTheme } from "./theme";
import { signOut, useStore } from "./store";

const TABS = [
  {
    to: "/",
    label: "Your climb",
    icon: <path d="M7 3v18M17 3v18M7 8h10M7 13h10M7 18h10" />,
  },
  {
    to: "/practice",
    label: "Practice",
    icon: <path d="M8 6l-5 6 5 6M16 6l5 6-5 6" />,
  },
  {
    to: "/contests",
    label: "Contests",
    icon: (
      <>
        <rect x="3.5" y="5" width="17" height="15" rx="2" />
        <path d="M3.5 10h17M8 3v4M16 3v4" />
      </>
    ),
  },
  {
    to: "/learn",
    label: "Learn the ropes",
    className: "tab-learn",
    icon: <path d="M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5V19c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5z M12 6v13.5" />,
  },
];

export function Logo() {
  // Crust's mark: a folded C on a rounded square. It follows the theme (dark square on light, light on dark).
  return (
    <svg className="logo" width="26" height="26" viewBox="0 0 128 128" aria-hidden="true">
      <rect width="128" height="128" rx="28" fill="currentColor" />
      <path d="M52 28H90a9 9 0 0 1 0 18H60L44 58V70L60 82H90a9 9 0 0 1 0 18H52L30 78V50Z" fill="var(--paper)" />
      <path d="M52 28L56 49L30 68.5V50Z" fill="var(--paper)" opacity=".6" />
    </svg>
  );
}

export function App() {
  useAccent();
  const theme = useTheme();
  const user = useStore((s) => s.profile?.user);
  const { pathname, state } = useLocation();
  // The problem page uses the whole window: no ladder, no footer.
  const fullBleed = useMatch("/problem/*") != null;
  // A problem opened from contest mode, and contest mode itself, belong to Contests.
  const inContest = useMatch("/contest/*") != null || (fullBleed && (state as { contest?: unknown } | null)?.contest != null);
  const inPaths = useMatch("/paths/*") != null;
  const inCompare = useMatch("/compare/*") != null;
  const lit = inContest ? "/contests" : fullBleed || inPaths ? "/practice" : inCompare ? "/" : null;

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="top">
        <Link className="brand" to="/" aria-label="Crust home">
          <Logo />
          Crust
        </Link>
        <nav className="tabs" aria-label="Sections">
          {TABS.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end
              // Pages under a tab keep that tab lit: problems under Practice, contest mode under Contests.
              className={[t.className, t.to === lit && "current"].filter(Boolean).join(" ")}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {t.icon}
              </svg>
              <span>{t.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="who">
          {user && (
            <>
              <span className="handle-name">{user.handle}</span>
              <button type="button" onClick={signOut}>
                Switch
              </button>
            </>
          )}
        </div>
        <button
          className="theme-toggle"
          type="button"
          onClick={toggleTheme}
          aria-label={theme === "day" ? "Switch to night theme" : "Switch to day theme"}
        >
          <svg className="sun" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="4.5" />
            <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" />
          </svg>
          <svg className="moon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
          </svg>
        </button>
      </header>

      {fullBleed ? (
        <main id="main" className="full">
          <Outlet />
        </main>
      ) : (
        <div className="shell">
          <Ladder />
          <main id="main">
            <section>
              <Outlet />
            </section>
          </main>
        </div>
      )}

      <footer className="foot" hidden={fullBleed}>
        <span>
          Crust is open source and isn't affiliated with Codeforces. Data comes from the public{" "}
          <a href="https://codeforces.com/apiHelp" target="_blank" rel="noopener">
            Codeforces API
          </a>
          .
        </span>
        <a href="https://github.com/TheVoidJulius/crust" target="_blank" rel="noopener">
          Source on GitHub
        </a>
      </footer>
    </>
  );
}
