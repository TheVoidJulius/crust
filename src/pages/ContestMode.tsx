import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { api, links, type Contest, type Problem } from "../api/codeforces";
import { ratingOf, useStore } from "../app/store";
import { cssVars, ErrorNote, Skeleton } from "../components/parts";
import { colorOf } from "../data/bands";
import { useAsync } from "../hooks/useAsync";
import { useNow } from "../hooks/useNow";
import {
  clockText,
  contestClock,
  contestResults,
  countingWindow,
  readRun,
  writeRun,
  type ClockState,
  type ProblemResult,
  type Run,
} from "../lib/contestMode";
import { contestFit, countdown, durationText } from "../lib/contests";
import { fmt } from "../lib/format";

const tries = (n: number) => `${n} wrong ${n === 1 ? "try" : "tries"}`;

/** How often your results refresh while the clock is running. */
const REFRESH_MS = 30_000;

export function ContestMode() {
  const contestId = Number(useParams().contestId);
  const valid = Number.isInteger(contestId) && contestId > 0;
  const handle = useStore((s) => s.profile?.user.handle ?? null);
  const rating = useStore(ratingOf);
  const nowSec = Math.floor(useNow() / 1000);

  const list = useAsync(api.contests, []);
  const listed = list.data?.find((c) => c.id === contestId);

  // Problems exist only once the contest has started.
  const started = listed?.startTimeSeconds != null && nowSec >= listed.startTimeSeconds;
  const standings = useAsync(
    () => (valid && listed && started ? api.contestProblems(contestId) : Promise.resolve(null)),
    [contestId, !!listed, started],
  );
  const contest: Contest | undefined = listed;

  const [run, setRunState] = useState(() => (valid ? readRun(contestId) : null));
  useEffect(() => setRunState(valid ? readRun(contestId) : null), [contestId, valid]);
  const setRun = (next: Run | null) => {
    writeRun(contestId, next);
    setRunState(next);
  };

  const clock = contest ? contestClock(contest, nowSec, run) : null;
  const ticking = clock?.kind === "live" || clock?.kind === "run";

  // Your submissions: now, every 30 seconds while the clock runs, and on Refresh.
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!ticking) return;
    const id = window.setInterval(() => document.visibilityState === "visible" && setTick((t) => t + 1), REFRESH_MS);
    return () => clearInterval(id);
  }, [ticking]);
  const subs = useAsync(
    () => (handle && standings.data ? api.contestSubmissions(contestId, handle) : Promise.resolve(null)),
    [contestId, handle, !!standings.data, tick],
  );
  const [checkedAt, setCheckedAt] = useState<number | null>(null);
  useEffect(() => {
    if (subs.data) setCheckedAt(Date.now());
  }, [subs.data]);

  const window_ = contest ? countingWindow(contest, run) : null;
  const results = useMemo(
    () => (subs.data ? contestResults(subs.data, window_) : new Map<string, ProblemResult>()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [subs.data, window_?.from, window_?.to],
  );

  useEffect(() => {
    if (!contest) return;
    document.title = `${contest.name} · Crust`;
    return () => {
      document.title = "Crust";
    };
  }, [contest]);

  if (!valid) return <ErrorNote>That isn't a contest number.</ErrorNote>;
  if (list.error) return <ErrorNote>{list.error.message}</ErrorNote>;
  if (!contest) {
    if (list.data) {
      return (
        <ErrorNote>
          There's no Codeforces contest {contestId}. Gym contests aren't supported yet.{" "}
          <Link to="/contests">Back to contests</Link>
        </ErrorNote>
      );
    }
    return <Skeleton rows={6} />;
  }

  const problems = standings.data ?? [];
  const solved = problems.filter((p) => results.get(p.index)?.solved).length;
  const fit = contestFit(contest, rating);
  // No spoilers while the clock runs: ratings show only once you're done.
  const showRatings = clock?.kind === "finished" || clock?.kind === "runOver";

  return (
    <div className="cm">
      <div className="ws-crumbs">
        <Link to="/contests">Contests</Link>
        <span aria-hidden="true">/</span>
        <span>{contestId}</span>
      </div>
      <header className="cm-head">
        <h1>{contest.name}</h1>
        <p className="sub">
          {durationText(contest.durationSeconds)} · {fit.text}{" "}
          <a href={links.contest(contestId)} target="_blank" rel="noopener">
            On Codeforces
          </a>
        </p>
      </header>

      {clock && (
        <ClockPanel clock={clock} contest={contest} run={run} solved={solved} total={problems.length} onRun={setRun} />
      )}

      {clock?.kind !== "before" && (
        <section className="cm-problems" aria-label="Problems">
          <div className="cm-score">
            <h2>Problems</h2>
            {handle ? (
              <span className="cm-status">
                {problems.length > 0 && (
                  <strong>
                    {solved} of {problems.length} solved
                  </strong>
                )}
                {subs.error ? (
                  <span className="bad"> · Couldn't check your submissions.</span>
                ) : (
                  checkedAt && <Checked at={checkedAt} />
                )}
                <button
                  type="button"
                  className="btn quiet small"
                  onClick={() => setTick((t) => t + 1)}
                  disabled={subs.loading}
                >
                  {subs.loading ? "Checking…" : "Refresh"}
                </button>
              </span>
            ) : (
              <span className="cm-status">
                <Link to="/">Enter your handle</Link> to see what you've solved here.
              </span>
            )}
          </div>
          {standings.error ? (
            <ErrorNote>{standings.error.message}</ErrorNote>
          ) : !standings.data ? (
            <Skeleton rows={5} />
          ) : (
            <div className="plist cm-list">
              {problems.map((p) => (
                <ProblemLine
                  key={p.index}
                  problem={p}
                  contest={contest}
                  result={results.get(p.index)}
                  showRating={showRatings}
                  timed={window_ != null}
                />
              ))}
            </div>
          )}
          {clock?.kind === "live" && (
            <p className="hint">
              This is the real contest. Submit from Crust with the extension, or on Codeforces; both count.
            </p>
          )}
        </section>
      )}
    </div>
  );
}

function Checked({ at }: { at: number }) {
  const now = useNow();
  const s = Math.max(0, Math.round((now - at) / 1000));
  return <span className="muted"> · checked {s < 5 ? "just now" : `${s}s ago`}</span>;
}

function ClockPanel({
  clock,
  contest,
  run,
  solved,
  total,
  onRun,
}: {
  clock: ClockState;
  contest: Contest;
  run: Run | null;
  solved: number;
  total: number;
  onRun: (run: Run | null) => void;
}) {
  const length = durationText(contest.durationSeconds);
  const nowSec = () => Math.floor(Date.now() / 1000);
  const start = () => onRun({ start: nowSec() });

  switch (clock.kind) {
    case "before":
      return (
        <div className="cm-clock">
          <span className="cm-label">Starts in</span>
          <span className="cm-time">{clock.startsIn == null ? "—" : countdown(clock.startsIn)}</span>
          <p>The problems appear here the moment it starts. Register on Codeforces first.</p>
          <a className="btn" href={links.contestRegistration(contest.id)} target="_blank" rel="noopener">
            Register
          </a>
        </div>
      );
    case "live":
    case "run": {
      const share = clock.elapsed / contest.durationSeconds;
      return (
        <div className={`cm-clock ${clock.kind}`}>
          <span className="cm-label">{clock.kind === "live" ? "Live · time left" : "Your run · time left"}</span>
          <span className={`cm-time${clock.left < 600 ? " soon" : ""}`} role="timer">
            {clockText(clock.left)}
          </span>
          <div className="cm-bar" aria-hidden="true">
            <i style={cssVars({ "--p": Math.min(1, share) })} />
          </div>
          {clock.kind === "run" && (
            <button type="button" className="btn quiet" onClick={() => run && onRun({ start: run.start, end: nowSec() })}>
              End run now
            </button>
          )}
        </div>
      );
    }
    case "testing":
      return (
        <div className="cm-clock">
          <span className="cm-label">Time's up</span>
          <p>Codeforces is running the full tests now. Final results and rating changes follow, usually within a few hours.</p>
        </div>
      );
    case "runOver":
      return (
        <div className="cm-clock">
          <span className="cm-label">Run over</span>
          <span className="cm-time">
            {solved} of {total}
          </span>
          <p>Solved in this run. Keep going on the rest: anything you solve now won't count toward it.</p>
          <div className="cm-actions">
            <button type="button" className="btn" onClick={start}>
              Start a new run
            </button>
            <button type="button" className="btn quiet" onClick={() => onRun(null)}>
              Clear
            </button>
          </div>
        </div>
      );
    case "finished":
      return (
        <div className="cm-clock">
          <span className="cm-label">Practise it</span>
          <p>
            This contest is over. Do it as a timed run: you get {length}, and only what you solve in that time counts here.
            Ratings stay hidden until the run ends.
          </p>
          <div className="cm-actions">
            <button type="button" className="btn" onClick={start}>
              Start a {length} run
            </button>
            <a className="btn quiet" href={links.virtual(contest.id)} target="_blank" rel="noopener">
              Virtual contest on Codeforces
            </a>
          </div>
        </div>
      );
  }
}

function ProblemLine({
  problem,
  contest,
  result,
  showRating,
  timed,
}: {
  problem: Problem;
  contest: Contest;
  result?: ProblemResult;
  showRating: boolean;
  timed: boolean;
}) {
  const state = result?.solved ? "solved" : result?.judging ? "judging" : result?.wrong ? "tried" : "none";
  const status = result?.solved
    ? timed && result.solvedAfter != null
      ? `Solved at ${clockText(result.solvedAfter, false)}${result.wrong ? ` · ${tries(result.wrong)}` : ""}`
      : "Solved"
    : result?.judging
      ? "Judging…"
      : result?.wrong
        ? tries(result.wrong)
        : "";
  return (
    <Link
      className={`prow cm-row ${state}`}
      to={`/problem/${contest.id}/${problem.index}`}
      state={{ contest: { id: contest.id, name: contest.name } }}
    >
      <span className="cm-letter">{problem.index}</span>
      <span>
        <span className="pname">{problem.name}</span>
        {status && <span className="ptags">{status}</span>}
      </span>
      <span className="psolved">{state === "solved" ? "✓" : ""}</span>
      {showRating && problem.rating != null ? (
        <span className="prate" style={cssVars({ "--c": colorOf(problem.rating) })}>
          {fmt(problem.rating)}
        </span>
      ) : (
        <span />
      )}
    </Link>
  );
}
