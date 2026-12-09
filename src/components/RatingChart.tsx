import type { RatingChange } from "../api/codeforces";
import { BANDS, colorOf } from "../data/bands";

const W = 720;
const H = 240;
const PAD = { l: 44, r: 14, t: 10, b: 26 };

/** Rating history as a line over the coloured rank bands. Colours come from the theme. */
export function RatingChart({ history }: { history: RatingChange[] }) {
  if (!history.length) return null;
  const vals = history.map((h) => h.newRating);
  const lo = Math.max(0, Math.floor((Math.min(...vals) - 150) / 100) * 100);
  const hi = Math.ceil((Math.max(...vals) + 150) / 100) * 100;
  const t0 = history[0].ratingUpdateTimeSeconds;
  const t1 = history[history.length - 1].ratingUpdateTimeSeconds;
  const plotW = W - PAD.l - PAD.r;
  const x = (t: number) => PAD.l + (t1 === t0 ? plotW / 2 : ((t - t0) / (t1 - t0)) * plotW);
  const y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);

  const years = [...new Set(history.map((h) => new Date(h.ratingUpdateTimeSeconds * 1000).getFullYear()))]
    .map((yr) => ({ yr, t: Date.UTC(yr, 0, 1) / 1000 }))
    .filter(({ t }) => t > t0 && t <= t1);
  const last = history[history.length - 1];

  return (
    <svg
      className="chart"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Rating went from ${history[0].newRating} to ${last.newRating} over ${history.length} contests`}
    >
      {BANDS.filter((b) => b.max >= lo && b.min <= hi).map((b) => {
        const top = y(Math.min(hi, b.max + 1));
        const bot = y(Math.max(lo, b.min));
        return (
          <g key={b.name}>
            <rect x={PAD.l} y={top} width={plotW} height={bot - top} style={{ fill: b.color }} opacity={0.14} />
            {bot - top >= 16 && (
              <text className="axis" x={PAD.l - 6} y={bot - 4} textAnchor="end">
                {Math.max(lo, b.min)}
              </text>
            )}
          </g>
        );
      })}
      {years.map(({ yr, t }) => (
        <text key={yr} className="axis" x={x(t)} y={H - 6} textAnchor="middle">
          {yr}
        </text>
      ))}
      <polyline className="line" points={history.map((h) => `${x(h.ratingUpdateTimeSeconds).toFixed(1)},${y(h.newRating).toFixed(1)}`).join(" ")} />
      {history.length < 80 &&
        history.map((h) => {
          const delta = h.newRating - h.oldRating;
          return (
            <circle key={h.contestId} className="dot" cx={x(h.ratingUpdateTimeSeconds)} cy={y(h.newRating)} r={3.5} style={{ fill: colorOf(h.newRating) }}>
              <title>{`${h.contestName}: ${h.newRating} (${delta >= 0 ? "+" : ""}${delta})`}</title>
            </circle>
          );
        })}
      <circle className="dot" cx={x(last.ratingUpdateTimeSeconds)} cy={y(last.newRating)} r={6} style={{ fill: colorOf(last.newRating), strokeWidth: 2 }} />
    </svg>
  );
}
