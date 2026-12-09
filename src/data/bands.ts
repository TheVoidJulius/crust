/** A rank on the Codeforces rating ladder. */
export interface Band {
  name: string;
  /** Short form used where space is tight, as people say it ("CM", "IGM"). */
  short: string;
  min: number;
  max: number;
  /** CSS colour. Each rank has its own variable so day and night themes can tune it. */
  color: string;
}

const band = (name: string, short: string, slug: string, min: number, max: number): Band => ({
  name,
  short,
  min,
  max,
  color: `var(--r-${slug})`,
});

/** Codeforces ranks, from the bottom of the ladder to the top. */
export const BANDS: readonly Band[] = [
  band("Newbie", "N", "newbie", 0, 1199),
  band("Pupil", "P", "pupil", 1200, 1399),
  band("Specialist", "S", "specialist", 1400, 1599),
  band("Expert", "E", "expert", 1600, 1899),
  band("Candidate Master", "CM", "cm", 1900, 2099),
  band("Master", "M", "master", 2100, 2299),
  band("International Master", "IM", "im", 2300, 2399),
  band("Grandmaster", "GM", "gm", 2400, 2599),
  band("International GM", "IGM", "igm", 2600, 2999),
  band("Legendary GM", "LGM", "lgm", 3000, 4999),
];

/** Colour used for people and problems that have no rating. */
export const UNRATED_COLOR = "var(--r-unrated)";

export function bandOf(rating: number): Band {
  return BANDS.find((b) => rating <= b.max) ?? BANDS[BANDS.length - 1];
}

export function nextBand(rating: number): Band | null {
  const i = BANDS.indexOf(bandOf(rating));
  return BANDS[i + 1] ?? null;
}

export function colorOf(rating: number | null | undefined): string {
  return rating == null ? UNRATED_COLOR : bandOf(rating).color;
}

/** How far through their current rank someone is, from 0 to 1. */
export function progressInBand(rating: number): number {
  const b = bandOf(rating);
  const next = nextBand(rating);
  if (!next) return 1;
  return Math.min(1, Math.max(0, (rating - b.min) / (next.min - b.min)));
}

/**
 * Relative height of each rank on the drawn ladder, bottom to top.
 * Wide ranks get more room, but never so much that one rank swamps the ladder.
 */
export function rungHeights(): number[] {
  return BANDS.map((b) => (b.min >= 3000 ? 40 : Math.min(84, Math.max(36, (b.max - b.min + 1) / 7))));
}

/**
 * Where a rating sits on the drawn ladder, as a fraction (0 = bottom, 1 = top).
 * Ranks have different heights, so this interpolates inside the rating's own rank.
 */
export function ladderPosition(rating: number, heights = rungHeights()): number {
  const total = heights.reduce((a, b) => a + b, 0);
  let y = 0;
  for (let i = 0; i < BANDS.length; i++) {
    const b = BANDS[i];
    if (rating > b.max && i < BANDS.length - 1) {
      y += heights[i];
      continue;
    }
    y += heights[i] * Math.min(1, Math.max(0, (rating - b.min) / (b.max - b.min + 1)));
    break;
  }
  return y / total;
}
