import { useEffect, useMemo } from "react";
import { Link, NavLink, useParams } from "react-router";
import { api, type Problem, type ProblemStatistics } from "../api/codeforces";
import { useStore } from "../app/store";
import { cssVars, ErrorNote, Skeleton } from "../components/parts";
import { colorOf } from "../data/bands";
import { pathById, pathIntro, PATHS, pathTitle, type PathDef } from "../data/paths";
import { t } from "../i18n";
import { tagHelp } from "../data/tags";
import { useAsync } from "../hooks/useAsync";
import { fmt } from "../lib/format";
import { buildPath, pathProgress, type PathProgress } from "../lib/paths";
import type { PickedProblem } from "../lib/practice";

const NO_SOLVES: ReadonlySet<string> = new Set();

/** Every path's problems, worked out once per problem list. */
function usePaths(data?: { problems: Problem[]; problemStatistics: ProblemStatistics[] }) {
  return useMemo(
    () => (data ? new Map(PATHS.map((p) => [p.id, buildPath(data.problems, data.problemStatistics, p)])) : null),
    [data],
  );
}

/** Practice's two ways in: by level, or by path. */
export function PracticeNav() {
  return (
    <nav className="subnav" aria-label={t("nav.practice")}>
      <NavLink to="/practice" className="subnav-link" end>
        {t("paths.byLevel")}
      </NavLink>
      <NavLink to="/paths" className="subnav-link">
        {t("paths.paths")}
      </NavLink>
      <NavLink to="/upsolve" className="subnav-link">
        {t("up.nav")}
      </NavLink>
      <NavLink to="/review" className="subnav-link">
        {t("rev.nav")}
      </NavLink>
      <NavLink to="/drill" className="subnav-link">
        {t("drill.nav")}
      </NavLink>
    </nav>
  );
}

export function Paths() {
  const { pathId } = useParams();
  const set = useAsync(api.problemset, []);
  const paths = usePaths(set.data);
  const profile = useStore((s) => s.profile);
  const solved = profile?.solved ?? NO_SOLVES;

  if (pathId) {
    const def = pathById(pathId);
    if (!def) {
      return (
        <ErrorNote>
          {t("paths.noPath", { id: pathId })} <Link to="/paths">{t("paths.seeAll")}</Link>
        </ErrorNote>
      );
    }
    return (
      <PathDetail
        def={def}
        steps={paths?.get(def.id)}
        error={set.error}
        solved={solved}
        signedIn={!!profile}
      />
    );
  }

  return (
    <>
      <PracticeNav />
      <h2>{t("paths.title")}</h2>
      <p className="sub">
        {t("paths.sub")} {profile ? "" : t("paths.track")}
      </p>
      {set.error ? (
        <ErrorNote>{set.error.message}</ErrorNote>
      ) : !paths ? (
        <Skeleton rows={6} />
      ) : (
        <div className="path-grid">
          {PATHS.map((def) => {
            const steps = paths.get(def.id) ?? [];
            return <PathCard key={def.id} def={def} progress={pathProgress(steps, solved)} signedIn={!!profile} />;
          })}
        </div>
      )}
    </>
  );
}

function PathCard({ def, progress, signedIn }: { def: PathDef; progress: PathProgress; signedIn: boolean }) {
  const finished = progress.total > 0 && progress.next == null;
  return (
    <Link className={`path-card${finished ? " done" : ""}`} to={`/paths/${def.id}`}>
      <span className="path-topic">{def.tag}</span>
      <span className="path-title">{pathTitle(def)}</span>
      <span className="path-help">{tagHelp(def.tag)}</span>
      <span className="path-range">
        <span style={cssVars({ "--c": colorOf(def.from) })}>{def.from}</span> →{" "}
        <span style={cssVars({ "--c": colorOf(def.to) })}>{def.to}</span> · {t("paths.nProblems", { n: progress.total })}
      </span>
      {signedIn && (
        <span className="path-progress">
          <span className="path-bar" aria-hidden="true">
            <i style={cssVars({ "--p": progress.total ? progress.done / progress.total : 0 })} />
          </span>
          {finished ? t("paths.finished") : t("paths.progress", { done: progress.done, all: progress.total })}
        </span>
      )}
    </Link>
  );
}

function PathDetail({
  def,
  steps,
  error,
  solved,
  signedIn,
}: {
  def: PathDef;
  steps?: PickedProblem[];
  error?: Error;
  solved: ReadonlySet<string>;
  signedIn: boolean;
}) {
  useEffect(() => {
    document.title = `${pathTitle(def)} · Crust`;
    return () => {
      document.title = "Crust";
    };
  }, [def.title]);

  const progress = steps ? pathProgress(steps, solved) : null;
  return (
    <div className="path">
      <div className="ws-crumbs">
        <Link to="/paths">{t("paths.paths")}</Link>
        <span aria-hidden="true">/</span>
        <span>{def.tag}</span>
      </div>
      <h1>{pathTitle(def)}</h1>
      <p className="sub">{pathIntro(def)}</p>
      {signedIn && progress && (
        <p className="path-status">
          {progress.next == null
            ? t("paths.allSolved", { n: progress.total })
            : t("paths.nSolved", { done: progress.done, all: progress.total })}
        </p>
      )}
      {error ? (
        <ErrorNote>{error.message}</ErrorNote>
      ) : !steps ? (
        <Skeleton rows={10} />
      ) : (
        <ol className="plist path-steps">
          {steps.map((p, i) => {
            const done = solved.has(p.key);
            const next = signedIn && progress?.next?.key === p.key;
            return (
              <li key={p.key}>
                <Link
                  className={`prow path-step${done ? " solved" : ""}${next ? " next" : ""}`}
                  to={`/problem/${p.contestId}/${p.index}`}
                  state={{ path: { id: def.id, title: def.title } }}
                >
                  <span className="path-num">{done ? "✓" : i + 1}</span>
                  <span>
                    <span className="pname">{p.name}</span>
                    <span className="ptags">
                      {next ? `${t("paths.nextUp")} · ` : ""}
                      {p.key}
                    </span>
                  </span>
                  <span className="psolved" title={t("common.solvedBy")}>
                    {t("common.nSolved", { n: fmt(p.solvedCount) })}
                  </span>
                  <span className="prate" style={cssVars({ "--c": colorOf(p.rating) })}>
                    {p.rating}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
      <p className="hint">{t("paths.stuck")}</p>
    </div>
  );
}
