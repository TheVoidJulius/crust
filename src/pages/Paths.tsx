import { useEffect, useMemo } from "react";
import { Link, NavLink, useParams } from "react-router";
import { api, type Problem, type ProblemStatistics } from "../api/codeforces";
import { useStore } from "../app/store";
import { cssVars, ErrorNote, Skeleton } from "../components/parts";
import { colorOf } from "../data/bands";
import { pathById, PATHS, type PathDef } from "../data/paths";
import { TAG_HELP } from "../data/tags";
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
    <nav className="subnav" aria-label="Practice">
      <NavLink to="/practice" className="subnav-link" end>
        By level
      </NavLink>
      <NavLink to="/paths" className="subnav-link">
        Paths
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
          There's no path called “{pathId}”. <Link to="/paths">See all paths</Link>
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
      <h2>Problem paths</h2>
      <p className="sub">
        Ten problems on one topic, from easy to a bit harder. Each step is the most-solved problem at its level, so
        statements are clear and the tests are fair. {profile ? "" : "Enter your handle on the first tab to track your progress."}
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
      <span className="path-title">{def.title}</span>
      <span className="path-help">{TAG_HELP[def.tag]}</span>
      <span className="path-range">
        <span style={cssVars({ "--c": colorOf(def.from) })}>{def.from}</span> →{" "}
        <span style={cssVars({ "--c": colorOf(def.to) })}>{def.to}</span> · {progress.total} problems
      </span>
      {signedIn && (
        <span className="path-progress">
          <span className="path-bar" aria-hidden="true">
            <i style={cssVars({ "--p": progress.total ? progress.done / progress.total : 0 })} />
          </span>
          {finished ? "Finished" : `${progress.done} of ${progress.total}`}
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
    document.title = `${def.title} · Crust`;
    return () => {
      document.title = "Crust";
    };
  }, [def.title]);

  const progress = steps ? pathProgress(steps, solved) : null;
  return (
    <div className="path">
      <div className="ws-crumbs">
        <Link to="/paths">Paths</Link>
        <span aria-hidden="true">/</span>
        <span>{def.tag}</span>
      </div>
      <h1>{def.title}</h1>
      <p className="sub">{def.intro}</p>
      {signedIn && progress && (
        <p className="path-status">
          {progress.next == null
            ? `All ${progress.total} solved. On to the next path!`
            : `${progress.done} of ${progress.total} solved.`}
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
                      {next ? "Next up · " : ""}
                      {p.key}
                    </span>
                  </span>
                  <span className="psolved" title="People who solved it">
                    {fmt(p.solvedCount)} solved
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
      <p className="hint">
        Stuck for more than half an hour? Read the editorial, then write the solution yourself without looking. That's
        how the idea sticks.
      </p>
    </div>
  );
}
