import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { api, links, type Contest, type Problem } from "../api/codeforces";
import { ratingOf, useStore } from "../app/store";
import { cssVars, ErrorNote, Skeleton } from "../components/parts";
import { canPredict, Predict } from "../components/Predict";
import { Race } from "../components/Race";
import { RoundReview } from "../components/RoundReview";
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
import { t, tn } from "../i18n";

const tries = (n: number) => tn("cm.tries", n);

/** How often your results refresh while the clock is running. */
const REFRESH_MS = 30_000;

export function ContestMode() {
  const contestId = Number(useParams().contestId);
  const valid = Number.isInteger(contestId) && contestId > 0;
  const handle = useStore((s) => s.profile?.user.handle ?? null);
  const rating = useStore(ratingOf);
  const profile = useStore((s) => s.profile);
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

  if (!valid) return <ErrorNote>{t("cm.notNumber")}</ErrorNote>;
  if (list.error) return <ErrorNote>{list.error.message}</ErrorNote>;
  if (!contest) {
    if (list.data) {
      return (
        <ErrorNote>
          {t("cm.noContest", { id: String(contestId) })} <Link to="/contests">{t("cm.back")}</Link>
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
        <Link to="/contests">{t("nav.contests")}</Link>
        <span aria-hidden="true">/</span>
        <span>{contestId}</span>
      </div>
      <header className="cm-head">
        <h1>{contest.name}</h1>
        <p className="sub">
          {durationText(contest.durationSeconds)} · {fit.text}{" "}
          <a href={links.contest(contestId)} target="_blank" rel="noopener">
            {t("cm.onCf")}
          </a>
        </p>
      </header>

      {clock && (
        <ClockPanel clock={clock} contest={contest} run={run} solved={solved} total={problems.length} onRun={setRun} />
      )}

      {handle && profile && clock?.kind === "finished" && profile.history.some((h) => h.contestId === contest.id) && (
        <RoundReview
          contest={contest}
          entry={profile.history.find((h) => h.contestId === contest.id)!}
          subs={subs.data ?? null}
          problems={problems}
          handle={handle}
        />
      )}

      {handle && clock && (clock.kind === "finished" || clock.kind === "run" || clock.kind === "runOver") && standings.data && (
        <Race contest={contest} clock={clock} problems={problems} results={results} you={handle} />
      )}

      {profile && canPredict(contest, profile, nowSec, fit.level === "counts") && (
        <Predict contest={contest} profile={profile} problems={problems} results={results} />
      )}

      {clock?.kind !== "before" && (
        <section className="cm-problems" aria-label={t("cmp.problems")}>
          <div className="cm-score">
            <h2>{t("cmp.problems")}</h2>
            {handle ? (
              <span className="cm-status">
                {problems.length > 0 && (
                  <strong>{t("cm.score", { done: solved, all: problems.length })}</strong>
                )}
                {subs.error ? (
                  <span className="bad"> · {t("cm.couldntCheck")}</span>
                ) : (
                  checkedAt && <Checked at={checkedAt} />
                )}
                <button
                  type="button"
                  className="btn quiet small"
                  onClick={() => setTick((t) => t + 1)}
                  disabled={subs.loading}
                >
                  {subs.loading ? t("cm.checking") : t("cm.refresh")}
                </button>
              </span>
            ) : (
              <span className="cm-status">
                <Link to="/">{t("cm.enterHandle")}</Link> {t("cm.enterHandleRest")}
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
            <p className="hint">{t("cm.real")}</p>
          )}
        </section>
      )}
    </div>
  );
}

function Checked({ at }: { at: number }) {
  const now = useNow();
  const s = Math.max(0, Math.round((now - at) / 1000));
  return <span className="muted"> · {s < 5 ? t("cm.checkedNow") : t("cm.checkedAgo", { s: String(s) })}</span>;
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
          <span className="cm-label">{t("cm.startsIn")}</span>
          <span className="cm-time">{clock.startsIn == null ? "—" : countdown(clock.startsIn)}</span>
          <p>{t("cm.appear")}</p>
          <a className="btn" href={links.contestRegistration(contest.id)} target="_blank" rel="noopener">
            {t("contest.register")}
          </a>
        </div>
      );
    case "live":
    case "run": {
      const share = clock.elapsed / contest.durationSeconds;
      return (
        <div className={`cm-clock ${clock.kind}`}>
          <span className="cm-label">{clock.kind === "live" ? t("cm.liveLeft") : t("cm.runLeft")}</span>
          <span className={`cm-time${clock.left < 600 ? " soon" : ""}`} role="timer">
            {clockText(clock.left)}
          </span>
          <div className="cm-bar" aria-hidden="true">
            <i style={cssVars({ "--p": Math.min(1, share) })} />
          </div>
          {clock.kind === "run" && (
            <button type="button" className="btn quiet" onClick={() => run && onRun({ start: run.start, end: nowSec() })}>
              {t("cm.endRun")}
            </button>
          )}
        </div>
      );
    }
    case "testing":
      return (
        <div className="cm-clock">
          <span className="cm-label">{t("cm.timesUp")}</span>
          <p>{t("cm.testing")}</p>
        </div>
      );
    case "runOver":
      return (
        <div className="cm-clock">
          <span className="cm-label">{t("cm.runOver")}</span>
          <span className="cm-time">{t("paths.progress", { done: solved, all: total })}</span>
          <p>{t("cm.runOverP")}</p>
          <div className="cm-actions">
            <button type="button" className="btn" onClick={start}>
              {t("cm.newRun")}
            </button>
            <button type="button" className="btn quiet" onClick={() => onRun(null)}>
              {t("cm.clear")}
            </button>
          </div>
        </div>
      );
    case "finished":
      return (
        <div className="cm-clock">
          <span className="cm-label">{t("cm.practise")}</span>
          <p>{t("cm.over", { length })}</p>
          <div className="cm-actions">
            <button type="button" className="btn" onClick={start}>
              {t("cm.startRun", { length })}
            </button>
            <a className="btn quiet" href={links.virtual(contest.id)} target="_blank" rel="noopener">
              {t("cm.virtual")}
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
      ? `${t("cm.solvedAt", { time: clockText(result.solvedAfter, false) })}${result.wrong ? ` · ${tries(result.wrong)}` : ""}`
      : t("cm.solved")
    : result?.judging
      ? t("cm.judging")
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
