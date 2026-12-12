import { Habits } from "../components/Habits";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { api, links } from "../api/codeforces";
import { loadHandle, loadSampleHandle, savedHandle, useStore, type Profile } from "../app/store";
import { ContestRow, Countdown, cssVars, ErrorNote, longDate, ProblemRows, Skeleton } from "../components/parts";
import { t, tn } from "../i18n";
import { RatingChart } from "../components/RatingChart";
import { bandOf, colorOf, nextBand, progressInBand } from "../data/bands";
import { verdictInfo, verdictName, verdictTone } from "../data/verdicts";
import { useAsync } from "../hooks/useAsync";
import { contestFit, divisionOf, upcoming } from "../lib/contests";
import { firstSteps, nextStep, showFirstSteps, stepsDone, type Step } from "../lib/firstSteps";
import { fmt } from "../lib/format";
import { pickProblems, targetLevel } from "../lib/practice";
import { UpsolveTeaser } from "./Upsolve";
import { ReviewTeaser } from "./Review";
import { PlanTeaser } from "./Plan";
import { WeakTopics } from "../components/WeakTopics";
import { Milestones } from "../components/Milestones";
import { commonestMiss, solvedByRating, verdictCounts } from "../lib/stats";

export function Climb() {
  const profile = useStore((s) => s.profile);
  return profile ? <ProfileView profile={profile} /> : <Welcome />;
}

/* ---------- Before a handle is entered ---------- */

function Welcome() {
  const [handle, setHandle] = useState(savedHandle() ?? "");
  const lookingUp = useStore((s) => s.lookingUp);
  const error = useStore((s) => s.error);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    loadHandle(handle);
  };
  const sample = async () => {
    const pick = await loadSampleHandle();
    if (pick) setHandle(pick);
  };

  return (
    <>
      <h1>{t("welcome.title")}</h1>
      <p className="lede">{t("welcome.lede")}</p>
      <form className="handle" onSubmit={submit}>
        <label className="sr" htmlFor="handleInput">
          {t("welcome.handle")}
        </label>
        <input
          id="handleInput"
          value={handle}
          onChange={(e) => setHandle(e.target.value)}
          placeholder={t("welcome.placeholder")}
          autoComplete="username"
          autoCapitalize="off"
          spellCheck={false}
          required
        />
        <button className="btn" type="submit" disabled={!!lookingUp}>
          {t("welcome.go")}
        </button>
      </form>
      <p className="hint">
        {t("welcome.noAccount")}{" "}
        <a href="https://codeforces.com/register" target="_blank" rel="noopener">
          {t("welcome.register")}
        </a>
        {t("welcome.or")}{" "}
        <button type="button" className="link" onClick={sample} disabled={!!lookingUp}>
          {t("welcome.sample")}
        </button>
        {t("welcome.end")}
      </p>
      <div aria-live="polite">
        {lookingUp ? <p className="status-line">{t("welcome.looking", { handle: lookingUp })}</p> : error && <ErrorNote>{error}</ErrorNote>}
      </div>
      <Starter />
    </>
  );
}

/** Useful before anyone types a handle: the next round for newcomers and three easy, popular problems. */
function Starter() {
  const contests = useAsync(api.contests, []);
  const problems = useAsync(api.problemset, []);
  const round = contests.data
    ? upcoming(contests.data).find((c) => {
        const d = divisionOf(c.name);
        return d?.below != null && d.below <= 1600;
      })
    : undefined;

  return (
    <div className="starter">
      <div>
        <h3>{t("starter.round")}</h3>
        <p className="sub">{t("starter.roundSub")}</p>
        {contests.error ? (
          <ErrorNote>{contests.error.message}</ErrorNote>
        ) : !contests.data ? (
          <Skeleton rows={1} />
        ) : round ? (
          <div className="clist">
            <ContestRow contest={round} rating={undefined} />
          </div>
        ) : (
          <p className="empty">{t("starter.none")}</p>
        )}
      </div>
      <div>
        <h3>{t("starter.problems")}</h3>
        <p className="sub">{t("starter.problemsSub")}</p>
        {problems.error ? (
          <ErrorNote>{problems.error.message}</ErrorNote>
        ) : !problems.data ? (
          <Skeleton rows={3} />
        ) : (
          <ProblemRows
            compact
            problems={pickProblems(problems.data.problems, problems.data.problemStatistics, { level: 800, limit: 3 })}
          />
        )}
      </div>
    </div>
  );
}

/* ---------- With a handle ---------- */

function NextStepText({ rating, rated }: { rating: number | null; rated: number }) {
  if (rating == null) {
    return <>{t("next.unrated")}</>;
  }
  const next = nextBand(rating);
  if (!next) return <>{t("next.top")}</>;
  const early = rated < 6 ? " " + t("next.early") : "";
  const tip = rating < 1400 ? t("next.tipLow") : t("next.tipHigh");
  return (
    <>
      <strong>{tn("next.points", next.min - rating)}</strong> {t("next.to", { band: next.name })} {tip}
      {early}
    </>
  );
}

function ProfileView({ profile }: { profile: Profile }) {
  const guideRead = useStore((s) => s.guideRead);
  const { user, history, subs, solved } = profile;
  const rating = user.rating ?? null;
  const band = rating != null ? bandOf(rating) : null;
  const next = rating != null ? nextBand(rating) : null;
  const last = history[history.length - 1];
  const delta = last ? last.newRating - last.oldRating : null;
  const progress = { hasSolved: solved.size > 0, hasRated: history.length > 0, readGuide: guideRead };

  return (
    <>
      <div className="status">
        <div>
          <div className="rank-name">{band ? band.name : t("common.unrated")}</div>
          {rating != null && (
            <div className="rank-num">
              {rating}
              {delta != null && (
                <span className={`delta ${delta >= 0 ? "up" : "down"}`}>
                  {delta >= 0 ? "+" : "−"}
                  {Math.abs(delta)} {t("climb.lastRound")}
                </span>
              )}
            </div>
          )}
        </div>
        <p className="togo">
          <NextStepText rating={rating} rated={history.length} />
        </p>
        {rating != null && band && next && (
          <div
            className="progress"
            aria-label={t("climb.progress", { p: Math.round(progressInBand(rating) * 100), band: next.name })}
          >
            <div className="progress-bar">
              <div style={cssVars({ "--p": progressInBand(rating) })} />
            </div>
            <div className="progress-ends">
              <span>
                {band.name} {band.min}
              </span>
              <span style={{ color: next.color }}>
                {next.name} {next.min}
              </span>
            </div>
          </div>
        )}
      </div>

      {showFirstSteps(progress) && <Checklist steps={firstSteps(progress)} handle={user.handle} solved={solved.size} />}

      <Habits subs={subs} />

      {last && (
        <p className="cmp-cta up-cta">
          <Link to={`/contest/${last.contestId}`}>{t("rr.climb", { name: last.contestName })}</Link>
        </p>
      )}

      <p className="cmp-cta">
        <Link to="/compare">{t("climb.compare")}</Link> {t("climb.compareRest")} <Link to="/friends">{t("friends.cta")}</Link>
      </p>

      <NextUp rating={rating} solved={solved} />

      <UpsolveTeaser profile={profile} />
      <ReviewTeaser profile={profile} />
      <PlanTeaser profile={profile} />

      <WeakTopics subs={subs} />

      {subs.length > 0 && <Milestones subs={subs} history={history} />}

      {history.length > 0 && (
        <div className="chart-wrap">
          <div className="block-head">
            <h3>{t("climb.ratingOverTime")}</h3>
            <span className="sub" style={{ margin: 0 }}>
              {tn("climb.ratedRounds", history.length)}
            </span>
          </div>
          <RatingChart history={history} />
        </div>
      )}

      {subs.length > 0 && <Stats profile={profile} />}
    </>
  );
}

function NextUp({ rating, solved }: { rating: number | null; solved: Set<string> }) {
  const problems = useAsync(api.problemset, []);
  const contests = useAsync(api.contests, []);
  const picks = problems.data
    ? pickProblems(problems.data.problems, problems.data.problemStatistics, {
        level: targetLevel(rating),
        solved,
        limit: 3,
      })
    : [];
  const round = contests.data ? upcoming(contests.data).find((c) => contestFit(c, rating).level === "counts") : undefined;

  return (
    <div className="next-up">
      <div>
        <div className="block-head">
          <h3>{t("climb.solveNext")}</h3>
          <Link className="link" to="/practice">
            {t("climb.moreProblems")}
          </Link>
        </div>
        {problems.error ? (
          <ErrorNote>{problems.error.message}</ErrorNote>
        ) : !problems.data ? (
          <Skeleton rows={3} />
        ) : picks.length ? (
          <ProblemRows compact problems={picks} />
        ) : (
          <p className="empty">{t("climb.solvedPopular")}</p>
        )}
      </div>
      <div>
        <div className="block-head">
          <h3>{t("climb.nextRound")}</h3>
          <Link className="link" to="/contests">
            {t("climb.allContests")}
          </Link>
        </div>
        {contests.error ? (
          <ErrorNote>{contests.error.message}</ErrorNote>
        ) : !contests.data ? (
          <Skeleton rows={1} />
        ) : round ? (
          <div className="next-contest">
            <div className="when">{longDate(new Date(round.startTimeSeconds! * 1000))}</div>
            <h3>{round.name}</h3>
            <Countdown start={round.startTimeSeconds!} />
            <a className="btn" href={links.contestRegistration(round.id)} target="_blank" rel="noopener">
              {t("contest.register")}
            </a>
          </div>
        ) : (
          <p className="empty">{t("climb.noRound")}</p>
        )}
      </div>
    </div>
  );
}

function Stats({ profile: { subs, solved } }: { profile: Profile }) {
  const byRating = solvedByRating(subs);
  const maxCount = Math.max(1, ...byRating.map((r) => r.count));
  const verdicts = verdictCounts(subs).slice(0, 5);
  const miss = commonestMiss(subs);
  const missInfo = miss ? verdictInfo(miss) : undefined;

  return (
    <div className="stats">
      <div>
        <h3>{t("climb.byDifficulty")}</h3>
        <p className="sub" style={{ margin: "4px 0 14px" }}>
          {tn("climb.solvedAim", solved.size)}
        </p>
        <div className="bars">
          {byRating.length ? (
            byRating.map(({ rating, count }) => (
              <div key={rating} className="bar" style={cssVars({ "--c": colorOf(rating) })}>
                <span>{rating}</span>
                <div style={{ width: `${(count / maxCount) * 100}%` }} />
                <span>{count}</span>
              </div>
            ))
          ) : (
            <p className="empty">{t("climb.nothingSolved")}</p>
          )}
        </div>
      </div>
      <div>
        <h3>{t("climb.howWent")}</h3>
        <p className="sub" style={{ margin: "4px 0 8px" }}>
          {tn("climb.subsTotal", subs.length)}
        </p>
        {verdicts.map(({ verdict, count }) => (
          <div key={verdict} className="verd">
            <span className={`v ${verdictTone(verdict)}`}>{verdictName(verdict)}</span>
            <span className="mono">{fmt(count)}</span>
          </div>
        ))}
        {missInfo && (
          <p className="tip">
            <b>{t("climb.commonMiss", { name: missInfo.name.toLowerCase() })}</b> {missInfo.help}
          </p>
        )}
      </div>
    </div>
  );
}

/* ---------- First steps for new accounts ---------- */

interface StepText {
  todo: () => string;
  done: (handle: string, solved: number) => React.ReactNode;
  action?: React.ReactNode;
}

const stepText = (): Record<Step["id"], StepText> => ({
  account: {
    todo: () => "",
    done: (handle) => (
      <>
        {t("steps.accountDone")} <b>{handle}</b>.
      </>
    ),
  },
  solve: {
    todo: () => t("steps.solveTodo"),
    done: (_, solved) => <>{tn("steps.solveDone", solved)}</>,
    action: (
      <Link className="btn" to="/problem/4/A">
        {t("steps.openWatermelon")}
      </Link>
    ),
  },
  guide: {
    todo: () => t("steps.guideTodo"),
    done: () => <>{t("steps.guideDone")}</>,
    action: (
      <Link className="btn quiet" to="/learn">
        {t("steps.readGuide")}
      </Link>
    ),
  },
  round: {
    todo: () => t("steps.roundTodo"),
    done: () => <>{t("steps.roundDone")}</>,
    action: (
      <Link className="btn quiet" to="/contests">
        {t("steps.seeRounds")}
      </Link>
    ),
  },
});

/** "Your first steps": shown to new accounts in place of empty charts. */
function Checklist({ steps, handle, solved }: { steps: Step[]; handle: string; solved: number }) {
  const current = nextStep(steps);
  const done = stepsDone(steps);
  return (
    <section className="first-steps" aria-labelledby="fs-title">
      <div className="block-head">
        <h3 id="fs-title">{t("steps.title")}</h3>
        <span className="fs-count">{t("steps.count", { done, all: steps.length })}</span>
      </div>
      <div className="progress-bar fs-bar">
        <div style={cssVars({ "--p": done / steps.length })} />
      </div>
      <ol className="checklist">
        {steps.map((step) => {
          const text = stepText()[step.id];
          const isCurrent = step === current;
          return (
            <li key={step.id} className={step.done ? "done" : isCurrent ? "current" : "todo"}>
              <span className="tick" aria-hidden="true">
                {step.done ? "✓" : ""}
              </span>
              <div>
                <h4>
                  {step.title}
                  {step.done && <span className="sr"> ({t("steps.doneMark")})</span>}
                </h4>
                {step.done ? <p>{text.done(handle, solved)}</p> : isCurrent && <p>{text.todo()}</p>}
                {isCurrent && text.action && <div className="fs-action">{text.action}</div>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
