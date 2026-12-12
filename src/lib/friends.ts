import { problemKey, type Submission, type User } from "../api/codeforces";

export const MAX_FRIENDS = 10;

/** Distinct problems accepted at or after `since` (unix seconds). */
export function solvedSince(subs: Submission[], since: number): number {
  return new Set(subs.filter((s) => s.verdict === "OK" && (s.creationTimeSeconds ?? 0) >= since).map((s) => problemKey(s.problem))).size;
}

export interface BoardRow {
  handle: string;
  rating: number | null;
  week: number;
  you: boolean;
}

/** This week's board: most problems first, then higher rating. */
export function board(users: User[], subsByHandle: Map<string, Submission[]>, since: number, you: string): BoardRow[] {
  return users
    .map((u) => ({
      handle: u.handle,
      rating: u.rating ?? null,
      week: solvedSince(subsByHandle.get(u.handle.toLowerCase()) ?? [], since),
      you: u.handle.toLowerCase() === you.toLowerCase(),
    }))
    .sort((a, b) => b.week - a.week || (b.rating ?? -1) - (a.rating ?? -1));
}

// Your friends' handles, kept in this browser.
const KEY = "crust.friends";
export const readFriends = (): string[] => (localStorage.getItem(KEY) ?? "").split(",").filter(Boolean);
export function writeFriends(list: string[]): void {
  localStorage.setItem(KEY, list.join(","));
}
/** Adds a handle (case-insensitive, no duplicates, at most MAX_FRIENDS). */
export function addFriend(list: string[], handle: string): string[] {
  if (list.some((h) => h.toLowerCase() === handle.toLowerCase()) || list.length >= MAX_FRIENDS) return list;
  return [...list, handle];
}
