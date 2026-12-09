import type { RatingChange } from "../api/codeforces";
import { BANDS, colorOf } from "../data/bands";
import { esc } from "../lib/html";

const W = 720;
const H = 240;
const PAD = { l: 44, r: 14, t: 10, b: 26 };
const LABEL = `font-size="11" font-family="JetBrains Mono, monospace" fill="#5B6577"`;

/** Rating history as an SVG line over the coloured rank bands. */
export function ratingChart(hist: RatingChange[]): string {
  if (!hist.length) return "";
  const vals = hist.map((h) => h.newRating);
  const lo = Math.max(0, Math.floor((Math.min(...vals) - 150) / 100) * 100);
  const hi = Math.ceil((Math.max(...vals) + 150) / 100) * 100;
  const t0 = hist[0].ratingUpdateTimeSeconds;
  const t1 = hist[hist.length - 1].ratingUpdateTimeSeconds;
  const plotW = W - PAD.l - PAD.r;

  const x = (t: number) => PAD.l + (t1 === t0 ? plotW / 2 : ((t - t0) / (t1 - t0)) * plotW);
  const y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);

  const stripes = BANDS.filter((b) => b.max >= lo && b.min <= hi)
    .map((b) => {
      const top = y(Math.min(hi, b.max + 1));
      const bot = y(Math.max(lo, b.min));
      const label = bot - top < 16 ? "" : `<text x="${PAD.l - 6}" y="${bot - 4}" text-anchor="end" ${LABEL}>${Math.max(lo, b.min)}</text>`;
      return `<rect x="${PAD.l}" y="${top}" width="${plotW}" height="${bot - top}" fill="${b.color}" opacity=".12"/>${label}`;
    })
    .join("");

  const years = [...new Set(hist.map((h) => new Date(h.ratingUpdateTimeSeconds * 1000).getFullYear()))];
  const yearTicks = years
    .map((yr) => {
      const t = Date.UTC(yr, 0, 1) / 1000;
      return t >= t0 && t <= t1 ? `<text x="${x(t)}" y="${H - 6}" text-anchor="middle" ${LABEL}>${yr}</text>` : "";
    })
    .join("");

  const points = hist.map((h) => `${x(h.ratingUpdateTimeSeconds).toFixed(1)},${y(h.newRating).toFixed(1)}`).join(" ");
  const dots =
    hist.length < 80
      ? hist
          .map((h) => {
            const delta = h.newRating - h.oldRating;
            return `<circle cx="${x(h.ratingUpdateTimeSeconds)}" cy="${y(h.newRating)}" r="3.5" fill="${colorOf(h.newRating)}" stroke="#fff" stroke-width="1.5"><title>${esc(h.contestName)}: ${h.newRating} (${delta >= 0 ? "+" : ""}${delta})</title></circle>`;
          })
          .join("")
      : "";
  const last = hist[hist.length - 1];

  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Rating went from ${hist[0].newRating} to ${last.newRating} over ${hist.length} contests">
    ${stripes}${yearTicks}
    <polyline points="${points}" fill="none" stroke="#17202E" stroke-width="2" stroke-linejoin="round"/>
    ${dots}
    <circle cx="${x(last.ratingUpdateTimeSeconds)}" cy="${y(last.newRating)}" r="6" fill="${colorOf(last.newRating)}" stroke="#fff" stroke-width="2"/>
  </svg>`;
}
