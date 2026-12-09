/** A rank on the Codeforces rating ladder. */
export interface Band {
  name: string;
  min: number;
  max: number;
  color: string;
}

/** Codeforces ranks, from the bottom of the ladder to the top. */
export const BANDS: readonly Band[] = [
  { name: "Newbie", min: 0, max: 1199, color: "#808080" },
  { name: "Pupil", min: 1200, max: 1399, color: "#2E8B3A" },
  { name: "Specialist", min: 1400, max: 1599, color: "#03A89E" },
  { name: "Expert", min: 1600, max: 1899, color: "#2F5BE0" },
  { name: "Candidate Master", min: 1900, max: 2099, color: "#AA00AA" },
  { name: "Master", min: 2100, max: 2299, color: "#F08C00" },
  { name: "International Master", min: 2300, max: 2399, color: "#E06A00" },
  { name: "Grandmaster", min: 2400, max: 2599, color: "#E5262B" },
  { name: "International GM", min: 2600, max: 2999, color: "#C40000" },
  { name: "Legendary GM", min: 3000, max: 4999, color: "#8B0000" },
];

/** Colour used for people and problems that have no rating. */
export const UNRATED_COLOR = "#9AA3B2";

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

/** Height in px of each rung on the drawn ladder, bottom to top. */
export function rungHeights(): number[] {
  return BANDS.map((b) =>
    b.min >= 3000 ? 40 : Math.min(84, Math.max(36, (b.max - b.min + 1) / 7)),
  );
}

/**
 * Where a rating sits on the drawn ladder, as a fraction (0 = bottom, 1 = top).
 * Rungs have different heights, so this interpolates inside the rating's own rung.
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
