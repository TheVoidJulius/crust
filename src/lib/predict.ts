/**
 * Codeforces' rating formula, as Mike Mirzayanov published it ("Open Codeforces Rating System",
 * 2015) and as tools like Carrot use it: each participant's expected place (seed) from everyone's
 * rating, the rating that would make their actual place the expected one, half the gap, then two
 * corrections so the total change is about zero.
 */

export interface Contestant {
  handle: string;
  /** Rating used for the calculation (1400 for a first rated round). */
  rating: number;
  /** Place among rated participants; ties share the lower (worse) place. */
  rank: number;
}

/** Chance that someone rated `a` finishes above someone rated `b`. */
export const winChance = (a: number, b: number) => 1 / (1 + Math.pow(10, (b - a) / 400));

const MAX = 8000;

/** Rating change for everyone, by handle. */
export function predictDeltas(contestants: Contestant[]): Map<string, number> {
  const n = contestants.length;
  const out = new Map<string, number>();
  if (!n) return out;

  // How many people have each rating, so a seed costs one pass over distinct ratings.
  const counts = new Map<number, number>();
  for (const c of contestants) counts.set(c.rating, (counts.get(c.rating) ?? 0) + 1);
  const ratings = [...counts.keys()];
  const low = Math.min(1, ...ratings);
  const seedCache = new Map<number, number>();
  /** Expected place of someone rated r against the whole field (themselves included, if in it). */
  const seedOf = (r: number) => {
    let s = seedCache.get(r);
    if (s == null) {
      s = 1;
      for (const x of ratings) s += counts.get(x)! * winChance(x, r);
      seedCache.set(r, s);
    }
    return s;
  };

  const deltas = contestants.map((c) => {
    // Your own chance of beating yourself is not part of your seed.
    const seed = seedOf(c.rating) - 0.5;
    const mid = Math.sqrt(c.rank * seed);
    let lo = low;
    let hi = MAX;
    while (hi - lo > 1) {
      const m = Math.floor((lo + hi) / 2);
      if (seedOf(m) - winChance(c.rating, m) < mid) hi = m;
      else lo = m;
    }
    return Math.trunc((lo - c.rating) / 2);
  });

  // Correction 1: the total change should be slightly negative.
  const sum = deltas.reduce((a, b) => a + b, 0);
  const inc1 = Math.trunc(-sum / n) - 1;
  for (let i = 0; i < n; i++) deltas[i] += inc1;

  // Correction 2: the top-rated group shouldn't gain in total (by at most -10 each).
  const order = contestants.map((_, i) => i).sort((a, b) => contestants[b].rating - contestants[a].rating);
  const top = Math.min(4 * Math.round(Math.sqrt(n)), n);
  const topSum = order.slice(0, top).reduce((s, i) => s + deltas[i], 0);
  const inc2 = Math.min(Math.max(Math.trunc(-topSum / top), -10), 0);
  contestants.forEach((c, i) => out.set(c.handle, deltas[i] + inc2));
  return out;
}

/** Places from scores: more points first, then less penalty. Ties share the lower place. */
export function placesFrom<T extends { points: number; penalty: number }>(rows: T[]): Array<T & { rank: number }> {
  const sorted = [...rows].sort((a, b) => b.points - a.points || a.penalty - b.penalty);
  const out: Array<T & { rank: number }> = [];
  for (let i = 0; i < sorted.length; ) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1].points === sorted[i].points && sorted[j + 1].penalty === sorted[i].penalty) j++;
    for (let k = i; k <= j; k++) out.push({ ...sorted[k], rank: j + 1 });
    i = j + 1;
  }
  return out;
}

/** New accounts start at 0 shown but 1400 in the formula; their first six rounds add these on top. */
export const NEWCOMER_BONUS = [500, 350, 250, 150, 100, 50];

/** The rating the formula uses, from the shown rating and how many rated rounds you've had. */
export function effectiveRating(shown: number, rounds: number): number {
  if (rounds >= NEWCOMER_BONUS.length) return shown;
  const given = NEWCOMER_BONUS.slice(0, rounds).reduce((a, b) => a + b, 0);
  return shown + 1400 - given;
}

/** The change you'd see on your profile: the formula's change plus any newcomer bonus. */
export function shownDelta(delta: number, rounds: number): number {
  return delta + (NEWCOMER_BONUS[rounds] ?? 0);
}

export interface Score {
  handle: string;
  points: number;
  penalty: number;
}

/** Your own score from your results, for when the public standings leave you out. */
export function scoreFrom(
  results: Map<string, { solved: boolean; wrong: number; solvedAfter?: number }>,
  problems: Array<{ index: string; points?: number }>,
  type: "CF" | "ICPC" | "IOI" | undefined,
): { points: number; penalty: number } {
  let points = 0;
  let penalty = 0;
  for (const p of problems) {
    const r = results.get(p.index);
    if (!r?.solved) continue;
    const minutes = Math.floor((r.solvedAfter ?? 0) / 60);
    if (type === "CF" && p.points) {
      points += Math.max(0.3 * p.points, p.points - (p.points / 250) * minutes - 50 * r.wrong);
    } else {
      points += 1;
      penalty += minutes + 10 * r.wrong;
    }
  }
  return { points: Math.round(points), penalty };
}

export interface Estimate {
  /** Change you'd see on your profile. */
  delta: number;
  /** The newcomer bonus included in `delta`, if any. */
  bonus: number;
  rank: number;
  field: number;
}

/**
 * Your rating change if the standings stay as they are. `ratings` holds shown ratings by
 * lower-case handle; anyone missing is new (1400 in the formula). Only people the round is rated
 * for count: below `below`, or at least `atLeast`.
 */
export function estimateChange(opts: {
  rows: Score[];
  ratings: Map<string, number>;
  bounds: { below?: number; atLeast?: number };
  me: Score & { shown: number; rounds: number };
}): Estimate {
  const { rows, ratings, bounds, me } = opts;
  const rated = (shown: number) => (bounds.below == null || shown < bounds.below) && (bounds.atLeast == null || shown >= bounds.atLeast);
  const mine = me.handle.toLowerCase();
  const field = rows
    .filter((r) => r.handle.toLowerCase() !== mine)
    .map((r) => {
      const shown = ratings.get(r.handle.toLowerCase());
      return { ...r, shown: shown ?? 0, rating: shown ?? 1400 };
    })
    .filter((r) => rated(r.shown));
  const everyone = [...field, { handle: me.handle, points: me.points, penalty: me.penalty, rating: effectiveRating(me.shown, me.rounds) }];
  const placed = placesFrom(everyone);
  const deltas = predictDeltas(placed.map((p) => ({ handle: p.handle, rating: p.rating, rank: p.rank })));
  const bonus = NEWCOMER_BONUS[me.rounds] ?? 0;
  return {
    delta: shownDelta(deltas.get(me.handle) ?? 0, me.rounds),
    bonus,
    rank: placed.find((p) => p.handle === me.handle)!.rank,
    field: placed.length,
  };
}
