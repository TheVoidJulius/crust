import { useEffect, useState, type CSSProperties } from "react";
import { ratingOf, useStore } from "../app/store";
import { BANDS, bandOf, colorOf, ladderPosition, rungHeights } from "../data/bands";

const heights = rungHeights();
const pos = (r: number) => ladderPosition(r, heights);
const vars = (v: Record<string, string | number>) => v as CSSProperties;

/**
 * The rating ladder: Crust's signature element. Two rails, a coloured rung where each rank
 * starts, and a marker at your exact rating that climbs into place when a handle loads.
 * The same markup stands upright on wide screens and lies down on phones (see styles.css).
 */
export function Ladder() {
  const rating = useStore(ratingOf);
  const user = useStore((s) => s.profile?.user);
  const here = rating != null ? bandOf(rating) : null;

  // Start the marker at the bottom, then move it, so the climb animates.
  const [markerPos, setMarkerPos] = useState(0);
  useEffect(() => {
    if (rating == null) return setMarkerPos(0);
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setMarkerPos(pos(rating))));
    return () => cancelAnimationFrame(id);
  }, [rating]);

  const top = BANDS[BANDS.length - 1];
  return (
    <aside className="rail" aria-label="Codeforces rating ladder">
      <div className="ladder">
        {here && (
          <div
            className="band-fill"
            style={vars({ "--c": here.color, "--from": pos(here.min), "--to": here === top ? 1 : pos(here.max + 1) })}
          />
        )}
        {BANDS.map((b) => (
          <div key={b.name} className={`rung${b === here ? " here" : ""}`} style={vars({ "--c": b.color, "--pos": pos(b.min) })}>
            <span className="rung-label">
              <b>
                <span className="full">{b.name}</span>
                <span className="abbr" title={b.name}>
                  {b.short}
                </span>
              </b>
              <i>{b.min >= 3000 ? "3000+" : b.min}</i>
            </span>
          </div>
        ))}
        {rating != null && (
          <div className="marker" style={vars({ "--pos": markerPos })} aria-label={`You are at ${rating}`}>
            <span>{rating}</span>
          </div>
        )}
      </div>
      <p className="rail-note">
        {!user ? (
          "Every account starts unrated. Your first rated contest puts you on the ladder."
        ) : user.rating == null ? (
          "You're not on the ladder yet. One rated contest puts you there."
        ) : user.maxRating != null ? (
          <>
            Your best: <b style={{ color: colorOf(user.maxRating) }}>{user.maxRating}</b>, {bandOf(user.maxRating).name}.
          </>
        ) : null}
      </p>
    </aside>
  );
}

/** Keeps the interface tinted with the colour of your rank. */
export function useAccent(): void {
  const rating = useStore(ratingOf);
  useEffect(() => {
    document.documentElement.style.setProperty("--accent", rating == null ? "var(--r-expert)" : colorOf(rating));
  }, [rating]);
}
