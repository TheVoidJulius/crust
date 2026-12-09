import { links, type Contest } from "../api/codeforces";
import { colorOf } from "../data/bands";
import { contestFit, countdown, durationText, type FitLevel } from "../lib/contests";
import { esc, fmt } from "../lib/html";
import { visibleTags, type PickedProblem } from "../lib/practice";

/** Problemset-style rows: code, name and topics, how many solved it, difficulty. */
export function problemRows(list: PickedProblem[], { compact = false } = {}): string {
  return `<div class="plist${compact ? " compact" : ""}">${list
    .map(
      (p) => `<a class="prow" href="${links.problem(p)}" target="_blank" rel="noopener">
        <span class="pcode">${esc(p.key)}</span>
        <span><span class="pname">${esc(p.name)}</span><span class="ptags">${visibleTags(p.tags).map(esc).join(", ") || "no topic listed"}</span></span>
        <span class="psolved" title="People who solved it">${fmt(p.solvedCount)} solved</span>
        <span class="prate" style="--c:${colorOf(p.rating)}">${p.rating}</span>
      </a>`,
    )
    .join("")}</div>`;
}

export const skeleton = (rows = 6) => `<div class="skeleton" aria-label="Loading">${"<i></i>".repeat(rows)}</div>`;

const FIT_COLOR: Record<FitLevel, string> = {
  counts: "var(--ok)",
  practice: "var(--r-unrated)",
  closed: "var(--bad)",
  unknown: "var(--r-unrated)",
};

const dayFmt = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const monFmt = new Intl.DateTimeFormat(undefined, { month: "short" });
const timeFmt = new Intl.DateTimeFormat(undefined, { weekday: "long", hour: "numeric", minute: "2-digit" });

export function dateTile(start: Date): string {
  return `<div class="date-tile" aria-hidden="true">
    <span class="dow">${dayFmt.format(start)}</span><span class="day">${start.getDate()}</span><span class="mon">${monFmt.format(start)}</span>
  </div>`;
}

/** A countdown element; the shared ticker in main.ts keeps every one of them current. */
export const countdownEl = (startSeconds: number) =>
  `<div class="count" data-start="${startSeconds}">${countdown(startSeconds - Date.now() / 1000)}</div>`;

export function contestRow(c: Contest, rating: number | null | undefined): string {
  const start = new Date(c.startTimeSeconds! * 1000);
  const fit = contestFit(c, rating);
  return `<article class="crow">
    ${dateTile(start)}
    <div>
      <h3>${esc(c.name)}</h3>
      <div class="when">${timeFmt.format(start)}, ${durationText(c.durationSeconds)}</div>
      <div class="fit" style="--c:${FIT_COLOR[fit.level]}">${fit.text}</div>
    </div>
    <div class="cside">
      ${countdownEl(c.startTimeSeconds!)}
      ${fit.level === "closed" ? "" : `<a class="btn quiet" href="${links.contestRegistration(c.id)}" target="_blank" rel="noopener">Register</a>`}
    </div>
  </article>`;
}

/** Updates every countdown on the page once a second. */
export function startTicker(): void {
  const tick = () =>
    document.querySelectorAll<HTMLElement>(".count[data-start]").forEach((el) => {
      const left = Number(el.dataset.start) - Date.now() / 1000;
      el.textContent = left > 0 ? countdown(left) : "Started";
      el.classList.toggle("soon", left > 0 && left < 3600);
    });
  tick();
  setInterval(tick, 1000);
}
