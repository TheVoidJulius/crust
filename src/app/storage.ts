/** Everything Crust keeps in the browser. Nothing is stored anywhere else. */
export const KEYS = {
  handle: "crust.handle",
  theme: "crust.theme",
  guideRead: "crust.guideRead",
  weeklyGoal: "crust.weeklyGoal",
} as const;

/** Before Crust was called Crust it was called Rungs; carry people's settings over. */
const OLD_KEYS: Record<keyof typeof KEYS, string> = {
  handle: "rungs.handle",
  theme: "rungs.theme",
  guideRead: "rungs.readGuide",
  weeklyGoal: "rungs.weeklyGoal",
};

export function migrateStorage(): void {
  for (const key of Object.keys(KEYS) as (keyof typeof KEYS)[]) {
    const old = localStorage.getItem(OLD_KEYS[key]);
    if (old !== null && localStorage.getItem(KEYS[key]) === null) localStorage.setItem(KEYS[key], old);
    localStorage.removeItem(OLD_KEYS[key]);
  }
}

export const read = (key: keyof typeof KEYS) => localStorage.getItem(KEYS[key]);
export const write = (key: keyof typeof KEYS, value: string | null) =>
  value === null ? localStorage.removeItem(KEYS[key]) : localStorage.setItem(KEYS[key], value);
