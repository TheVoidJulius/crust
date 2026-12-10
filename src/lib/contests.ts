import type { Contest } from "../api/codeforces";
import { t, tn } from "../i18n";

export interface Division {
  label: string;
  /** Rated only for people below this rating. */
  below?: number;
  /** Rated only for people at or above this rating; others can't register. */
  atLeast?: number;
  unrated?: boolean;
}

/** Works out the division of a round from its name. Returns null when the name doesn't say. */
export function divisionOf(name: string): Division | null {
  const n = name.toLowerCase();
  if (n.includes("unrated")) return { label: t("div.unrated"), unrated: true };
  if (n.includes("div. 4")) return { label: "Div. 4", below: 1400 };
  if (n.includes("div. 3")) return { label: "Div. 3", below: 1600 };
  if (n.includes("educational")) return { label: t("div.educational"), below: 2100 };
  if (n.includes("div. 1") && n.includes("div. 2")) return { label: "Div. 1 + 2" };
  if (n.includes("div. 2")) return { label: "Div. 2", below: 2100 };
  if (n.includes("div. 1")) return { label: "Div. 1", atLeast: 1900 };
  return null;
}

export type FitLevel = "counts" | "practice" | "closed" | "unknown";

export interface Fit {
  level: FitLevel;
  text: string;
}

/**
 * Says, in plain words, whether a contest is right for someone.
 * `rating` is undefined for a person who hasn't entered a handle, null for an unrated account.
 */
export function contestFit(contest: Pick<Contest, "name">, rating: number | null | undefined): Fit {
  const d = divisionOf(contest.name);
  if (!d) return { level: "unknown", text: t("fit.unknown") };
  if (d.unrated) return { level: "practice", text: t("fit.unrated") };

  const range =
    d.atLeast != null
      ? t("fit.atLeast", { r: String(d.atLeast) })
      : d.below != null
        ? t("fit.below", { r: String(d.below) })
        : t("fit.everyone");
  const head = t("fit.head", { div: d.label, range });
  const beginnerFriendly = d.below != null && d.below <= 1600;

  if (rating === undefined) {
    return {
      level: beginnerFriendly ? "counts" : "unknown",
      text: head + (beginnerFriendly ? " " + t("fit.goodFirst") : ""),
    };
  }
  const r = rating ?? 0;
  if (d.atLeast != null && r < d.atLeast) {
    return { level: "closed", text: `${head} ${t("fit.closed")}` };
  }
  if (d.below != null && r >= d.below) {
    return { level: "practice", text: `${head} ${t("fit.practice")}` };
  }
  return {
    level: "counts",
    text: `${head} ${t("fit.counts")}${beginnerFriendly ? " " + t("fit.newer") : ""}`,
  };
}

export function upcoming(contests: Contest[]): Contest[] {
  return contests
    .filter((c) => c.phase === "BEFORE" && c.startTimeSeconds != null)
    .sort((a, b) => a.startTimeSeconds! - b.startTimeSeconds!);
}

/** "2d 3h 4m" when a day or more away, otherwise "3h 04m 09s". */
export function countdown(secondsLeft: number): string {
  let s = Math.max(0, Math.floor(secondsLeft));
  const d = Math.floor(s / 86400);
  s %= 86400;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return d
    ? t("time.dhm", { d: String(d), h: String(h), m: String(m) })
    : t("time.hms", { h: String(h), m: pad(m), s: pad(sec) });
}

export function durationText(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  const hours = h ? tn("time.hours", h) : "";
  const mins = m ? tn("time.minutes", m) : "";
  return [hours, mins].filter(Boolean).join(" ") || tn("time.minutes", 0);
}
