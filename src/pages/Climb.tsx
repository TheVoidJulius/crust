import { Habits } from "../components/Habits";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { api, links } from "../api/codeforces";
import { loadHandle, loadSampleHandle, savedHandle, useStore, type Profile } from "../app/store";
import { ContestRow, Countdown, cssVars, ErrorNote, longDateFmt, ProblemRows, Skeleton } from "../components/parts";
import { RatingChart } from "../components/RatingChart";
import { bandOf, colorOf, nextBand, progressInBand } from "../data/bands";
import { verdictInfo, verdictName, verdictTone } from "../data/verdicts";
import { useAsync } from "../hooks/useAsync";
import { contestFit, divisionOf, upcoming } from "../lib/contests";
import { firstSteps, nextStep, showFirstSteps, stepsDone, type Step } from "../lib/firstSteps";
import { fmt, plural } from "../lib/format";
import { pickProblems, targetLevel } from "../lib/practice";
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
      <h1>Get good at Codeforces, one rung at a time.</h1>
      <p className="lede">
        Enter your handle to see where you stand, which problems to solve next, and which contests count for you.
      </p>
      <form className="handle" onSubmit={submit}>
        <label className="sr" htmlFor="handleInput">
          Codeforces handle
        </label>
        <input
          id="handleInput"
          value={handle}
          onChange={(e) => setHandle(e.target.value)}
          placeholder="Your Codeforces handle"
          autoComplete="username"
          autoCapitalize="off"
          spellCheck={false}
          required
        />
        <button className="btn" type="submit" disabled={!!lookingUp}>
          Show my climb
        </button>
      </form>
      <p className="hint">
        No account yet?{" "}
        <a href="https://codeforces.com/register" target="_blank" rel="noopener">
          Register on Codeforces
        </a>
        , or{" "}
        <button type="button" className="link" onClick={sample} disabled={!!lookingUp}>
          look around with a sample handle
        </button>
        .
      </p>
      <div aria-live="polite">
        {lookingUp ? <p className="status-line">Looking up {lookingUp}…</p> : error && <ErrorNote>{error}</ErrorNote>}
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
        <h3>Next round for newcomers</h3>
        <p className="sub">Div. 3 and Div. 4 rounds are written for people starting out.</p>
        {contests.error ? (
          <ErrorNote>{contests.error.message}</ErrorNote>
        ) : !contests.data ? (
          <Skeleton rows={1} />
        ) : round ? (
          <div className="clist">
            <ContestRow contest={round} rating={undefined} />
          </div>
        ) : (
          <p className="empty">None scheduled yet. Check the Contests tab for every upcoming round.</p>
        )}
      </div>
      <div>
        <h3>Three problems to start with</h3>
        <p className="sub">Short, friendly problems that thousands of people have solved.</p>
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
    return (
      <>
        You haven't played a rated contest yet. Join any Div. 4, Div. 3 or Educational round to get your first rating.
      </>
    );
  }
  const next = nextBand(rating);
  if (!next) return <>You're at the top of the ladder.</>;
  const early = rated < 6 ? " Your first six rated rounds move your rating faster, so keep going." : "";
  const tip =
    rating < 1400
      ? "Solving A and B quickly in Div. 3 and Div. 4 rounds is the fastest way up."
      : "Solving one more problem per round than usual will get you there.";
  return (
    <>
      <strong>{next.min - rating} points</strong> to {next.name}. {tip}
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
          <div className="rank-name">{band ? band.name : "Unrated"}</div>
          {rating != null && (
            <div className="rank-num">
              {rating}
              {delta != null && (
                <span className={`delta ${delta >= 0 ? "up" : "down"}`}>
                  {delta >= 0 ? "+" : "−"}
                  {Math.abs(delta)} last round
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
            aria-label={`${Math.round(progressInBand(rating) * 100)}% of the way to ${next.name}`}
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

      <p className="cmp-cta">
        <Link to="/compare">
          Compare with a friend
        </Link>{" "}
        to see who's ahead, and what they've solved that you haven't.
      </p>

      <NextUp rating={rating} solved={solved} />

      {history.length > 0 && (
        <div className="chart-wrap">
          <div className="block-head">
            <h3>Rating over time</h3>
            <span className="sub" style={{ margin: 0 }}>
              {plural(history.length, "rated round")}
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
          <h3>Solve these next</h3>
          <Link className="link" to="/practice">
            More problems
          </Link>
        </div>
        {problems.error ? (
          <ErrorNote>{problems.error.message}</ErrorNote>
        ) : !problems.data ? (
          <Skeleton rows={3} />
        ) : picks.length ? (
          <ProblemRows compact problems={picks} />
        ) : (
          <p className="empty">You've solved the popular ones at this level. Try one step harder on the Practice tab.</p>
        )}
      </div>
      <div>
        <div className="block-head">
          <h3>Your next rated round</h3>
          <Link className="link" to="/contests">
            All contests
          </Link>
        </div>
        {contests.error ? (
          <ErrorNote>{contests.error.message}</ErrorNote>
        ) : !contests.data ? (
          <Skeleton rows={1} />
        ) : round ? (
          <div className="next-contest">
            <div className="when">{longDateFmt.format(new Date(round.startTimeSeconds! * 1000))}</div>
            <h3>{round.name}</h3>
            <Countdown start={round.startTimeSeconds!} />
            <a className="btn" href={links.contestRegistration(round.id)} target="_blank" rel="noopener">
              Register
            </a>
          </div>
        ) : (
          <p className="empty">
            No rated round for your level is scheduled yet. New ones usually appear a week or two ahead.
          </p>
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
        <h3>Solved by difficulty</h3>
        <p className="sub" style={{ margin: "4px 0 14px" }}>
          {plural(solved.size, "problem")} solved. Aim to fill the row just above your rating.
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
            <p className="empty">Nothing solved yet. Your first accepted problem will show up here.</p>
          )}
        </div>
      </div>
      <div>
        <h3>How your submissions went</h3>
        <p className="sub" style={{ margin: "4px 0 8px" }}>
          {plural(subs.length, "submission")} in total.
        </p>
        {verdicts.map(({ verdict, count }) => (
          <div key={verdict} className="verd">
            <span className={`v ${verdictTone(verdict)}`}>{verdictName(verdict)}</span>
            <span className="mono">{fmt(count)}</span>
          </div>
        ))}
        {missInfo && (
          <p className="tip">
            <b>Most common miss: {missInfo.name.toLowerCase()}.</b> {missInfo.help}
          </p>
        )}
      </div>
    </div>
  );
}

/* ---------- First steps for new accounts ---------- */

interface StepText {
  todo: string;
  done: (handle: string, solved: number) => React.ReactNode;
  action?: React.ReactNode;
}

const STEP_TEXT: Record<Step["id"], StepText> = {
  account: {
    todo: "",
    done: (handle) => (
      <>
        Done. Codeforces knows you as <b>{handle}</b>.
      </>
    ),
  },
  solve: {
    todo: "Pick one from the list below and write your solution in Crust's editor, then submit it on Codeforces. Watermelon is most people's first.",
    done: (_, solved) => <>Done. {plural(solved, "problem")} solved so far.</>,
    action: (
      <Link className="btn" to="/problem/4/A">
        Open Watermelon
      </Link>
    ),
  },
  guide: {
    todo: "A few minutes on how a round goes and what the judge's verdicts mean.",
    done: () => <>Done. Come back to it any time from the Learn tab.</>,
    action: (
      <Link className="btn quiet" to="/learn">
        Read the guide
      </Link>
    ),
  },
  round: {
    todo: "Register for a Div. 3 or Div. 4 round; they're written for people starting out. Solving even one problem gets you on the ladder.",
    done: () => <>Done. You're on the ladder.</>,
    action: (
      <Link className="btn quiet" to="/contests">
        See rounds for you
      </Link>
    ),
  },
};

/** "Your first steps": shown to new accounts in place of empty charts. */
function Checklist({ steps, handle, solved }: { steps: Step[]; handle: string; solved: number }) {
  const current = nextStep(steps);
  const done = stepsDone(steps);
  return (
    <section className="first-steps" aria-labelledby="fs-title">
      <div className="block-head">
        <h3 id="fs-title">Your first steps</h3>
        <span className="fs-count">
          {done} of {steps.length} done
        </span>
      </div>
      <div className="progress-bar fs-bar">
        <div style={cssVars({ "--p": done / steps.length })} />
      </div>
      <ol className="checklist">
        {steps.map((step) => {
          const t = STEP_TEXT[step.id];
          const isCurrent = step === current;
          return (
            <li key={step.id} className={step.done ? "done" : isCurrent ? "current" : "todo"}>
              <span className="tick" aria-hidden="true">
                {step.done ? "✓" : ""}
              </span>
              <div>
                <h4>
                  {step.title}
                  {step.done && <span className="sr"> (done)</span>}
                </h4>
                {step.done ? <p>{t.done(handle, solved)}</p> : isCurrent && <p>{t.todo}</p>}
                {isCurrent && t.action && <div className="fs-action">{t.action}</div>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
