import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router";
import { links, type Contest } from "../api/codeforces";
import { colorOf } from "../data/bands";
import { useNow } from "../hooks/useNow";
import { contestFit, countdown, durationText, type FitLevel } from "../lib/contests";
import { fmt } from "../lib/format";
import { dateFmt, t } from "../i18n";
import { contestsToIcs, downloadIcs, icsFileName } from "../lib/ics";
import { visibleTags, type PickedProblem } from "../lib/practice";

export const cssVars = (v: Record<string, string | number>) => v as CSSProperties;

export function Skeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="skeleton" aria-label={t("common.loading")}>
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
export function ProblemRows<P extends PickedProblem>({
  problems,
  compact = false,
  note,
}: {
  problems: P[];
  compact?: boolean;
  /** A short marker shown before the topics, such as "tried". */
  note?: (p: P) => string | null;
}) {
  return (
    <div className={`plist${compact ? " compact" : ""}`}>
      {problems.map((p) => (
        <Link key={p.key} className="prow" to={`/problem/${p.contestId}/${p.index}`}>
          <span className="pcode">{p.key}</span>
          <span>
            <span className="pname">{p.name}</span>
            <span className="ptags">
              {note?.(p) && <b className="pnote">{note(p)}</b>}
              {visibleTags(p.tags).join(", ") || t("common.noTopic")}
            </span>
          </span>
          <span className="psolved" title={t("common.solvedBy")}>
            {t("common.nSolved", { n: fmt(p.solvedCount) })}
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
  return <div className={`count${left > 0 && left < 3600 ? " soon" : ""}`}>{left > 0 ? countdown(left) : t("contest.started")}</div>;
}

const FIT_COLOR: Record<FitLevel, string> = {
  counts: "var(--ok)",
  practice: "var(--r-unrated)",
  closed: "var(--bad)",
  unknown: "var(--r-unrated)",
};

const dayFmt = () => dateFmt({ weekday: "short" });
const monFmt = () => dateFmt({ month: "short" });
const timeFmt = () => dateFmt({ weekday: "long", hour: "numeric", minute: "2-digit" });
/** "Saturday, 14 December, 17:35" in the current language. */
export const longDate = (d: Date) => dateFmt({ weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(d);

export function ContestRow({ contest, rating }: { contest: Contest; rating: number | null | undefined }) {
  const start = new Date(contest.startTimeSeconds! * 1000);
  const fit = contestFit(contest, rating);
  return (
    <article className="crow">
      <div className="date-tile" aria-hidden="true">
        <span className="dow">{dayFmt().format(start)}</span>
        <span className="day">{start.getDate()}</span>
        <span className="mon">{monFmt().format(start)}</span>
      </div>
      <div>
        <h3>{contest.name}</h3>
        <div className="when">
          {timeFmt().format(start)}, {durationText(contest.durationSeconds)}
        </div>
        <div className="fit" style={cssVars({ "--c": FIT_COLOR[fit.level] })}>
          {fit.text}
        </div>
      </div>
      <div className="cside">
        <Countdown start={contest.startTimeSeconds!} />
        {fit.level !== "closed" && (
          <a className="btn quiet" href={links.contestRegistration(contest.id)} target="_blank" rel="noopener">
            {t("contest.register")}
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
            {t("contest.addCal")}
          </button>
          <Link className="cm-link" to={`/contest/${contest.id}`}>
            {t("contest.mode")}
          </Link>
        </span>
      </div>
    </article>
  );
}
