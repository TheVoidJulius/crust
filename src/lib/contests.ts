import type { Contest } from "../api/codeforces";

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
  if (n.includes("unrated")) return { label: "Unrated round", unrated: true };
  if (n.includes("div. 4")) return { label: "Div. 4", below: 1400 };
  if (n.includes("div. 3")) return { label: "Div. 3", below: 1600 };
  if (n.includes("educational")) return { label: "Educational", below: 2100 };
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
  if (!d) return { level: "unknown", text: "Check the announcement for who it's rated for." };
  if (d.unrated) return { level: "practice", text: "Unrated: anyone can join for practice and your rating won't change." };

  const range =
    d.atLeast != null ? `rated for ${d.atLeast} and above` : d.below != null ? `rated for under ${d.below}` : "rated for everyone";
  const beginnerFriendly = d.below != null && d.below <= 1600;

  if (rating === undefined) {
    return {
      level: beginnerFriendly ? "counts" : "unknown",
      text: `${d.label}, ${range}.${beginnerFriendly ? " A good first contest." : ""}`,
    };
  }
  const r = rating ?? 0;
  if (d.atLeast != null && r < d.atLeast) {
    return { level: "closed", text: `${d.label}, ${range}. You can't register for this one yet.` };
  }
  if (d.below != null && r >= d.below) {
    return { level: "practice", text: `${d.label}, ${range}. You can join, but it won't change your rating.` };
  }
  return {
    level: "counts",
    text: `${d.label}, ${range}. This counts for you.${beginnerFriendly ? " Written with newer people in mind." : ""}`,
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
  return d ? `${d}d ${h}h ${m}m` : `${h}h ${pad(m)}m ${pad(sec)}s`;
}

export function durationText(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  const hours = h ? `${h} hour${h === 1 ? "" : "s"}` : "";
  const mins = m ? `${m} minutes` : "";
  return [hours, mins].filter(Boolean).join(" ") || "0 minutes";
}
