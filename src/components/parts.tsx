import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router";
import { links, type Contest } from "../api/codeforces";
import { colorOf } from "../data/bands";
import { useNow } from "../hooks/useNow";
import { contestFit, countdown, durationText, type FitLevel } from "../lib/contests";
import { fmt } from "../lib/format";
import { contestsToIcs, downloadIcs, icsFileName } from "../lib/ics";
import { visibleTags, type PickedProblem } from "../lib/practice";

export const cssVars = (v: Record<string, string | number>) => v as CSSProperties;

export function Skeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="skeleton" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <i key={i} />
      ))}
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p className="error" role="alert">
      {children}
    </p>
  );
}

/** Problemset-style rows: code, name and topics, how many solved it, difficulty. */
export function ProblemRows({ problems, compact = false }: { problems: PickedProblem[]; compact?: boolean }) {
  return (
    <div className={`plist${compact ? " compact" : ""}`}>
      {problems.map((p) => (
        <Link key={p.key} className="prow" to={`/problem/${p.contestId}/${p.index}`}>
          <span className="pcode">{p.key}</span>
          <span>
            <span className="pname">{p.name}</span>
            <span className="ptags">{visibleTags(p.tags).join(", ") || "no topic listed"}</span>
          </span>
          <span className="psolved" title="People who solved it">
            {fmt(p.solvedCount)} solved
          </span>
          <span className="prate" style={cssVars({ "--c": colorOf(p.rating) })}>
            {p.rating}
          </span>
        </Link>
      ))}
    </div>
  );
}

/** A live countdown to a start time; reads "Started" once it has begun. */
export function Countdown({ start }: { start: number }) {
  const now = useNow();
  const left = start - now / 1000;
  return <div className={`count${left > 0 && left < 3600 ? " soon" : ""}`}>{left > 0 ? countdown(left) : "Started"}</div>;
}

const FIT_COLOR: Record<FitLevel, string> = {
  counts: "var(--ok)",
  practice: "var(--r-unrated)",
  closed: "var(--bad)",
  unknown: "var(--r-unrated)",
};

const dayFmt = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const monFmt = new Intl.DateTimeFormat(undefined, { month: "short" });
const timeFmt = new Intl.DateTimeFormat(undefined, { weekday: "long", hour: "numeric", minute: "2-digit" });
export const longDateFmt = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "numeric",
  minute: "2-digit",
});

export function ContestRow({ contest, rating }: { contest: Contest; rating: number | null | undefined }) {
  const start = new Date(contest.startTimeSeconds! * 1000);
  const fit = contestFit(contest, rating);
  return (
    <article className="crow">
      <div className="date-tile" aria-hidden="true">
        <span className="dow">{dayFmt.format(start)}</span>
        <span className="day">{start.getDate()}</span>
        <span className="mon">{monFmt.format(start)}</span>
      </div>
      <div>
        <h3>{contest.name}</h3>
        <div className="when">
          {timeFmt.format(start)}, {durationText(contest.durationSeconds)}
        </div>
        <div className="fit" style={cssVars({ "--c": FIT_COLOR[fit.level] })}>
          {fit.text}
        </div>
      </div>
      <div className="cside">
        <Countdown start={contest.startTimeSeconds!} />
        {fit.level !== "closed" && (
          <a className="btn quiet" href={links.contestRegistration(contest.id)} target="_blank" rel="noopener">
            Register
          </a>
        )}
        <span className="cside-links">
          <button
            type="button"
            className="link"
            onClick={() =>
              downloadIcs(icsFileName(contest.name), contestsToIcs([contest], { note: () => fit.text }))
            }
          >
            Add to calendar
          </button>
          <Link className="cm-link" to={`/contest/${contest.id}`}>
            Contest mode
          </Link>
        </span>
      </div>
    </article>
  );
}
