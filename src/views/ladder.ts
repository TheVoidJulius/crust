import { BANDS, bandOf, colorOf, ladderPosition, rungHeights } from "../data/bands";
import { $, esc } from "../lib/html";
import { myRating, state } from "../state";

/**
 * The rating ladder: the app's signature element. Two rails, a coloured rung where each
 * rank starts, and a marker at your exact rating that climbs into place when you load a handle.
 * The same markup is drawn upright on wide screens and lying down on phones (see styles.css).
 */
export function renderLadder(): void {
  const rating = myRating();
  const heights = rungHeights();
  const pos = (r: number) => ladderPosition(r, heights);
  const here = rating != null ? bandOf(rating) : null;

  const fill = here
    ? `<div class="band-fill" style="--c:${here.color};--from:${pos(here.min)};--to:${here === BANDS[BANDS.length - 1] ? 1 : pos(here.max + 1)}"></div>`
    : "";

  const rungs = BANDS.map(
    (b) => `<div class="rung${b === here ? " here" : ""}" style="--c:${b.color};--pos:${pos(b.min)}">
      <span class="rung-label"><b><span class="full">${b.name}</span><span class="abbr" title="${b.name}">${b.short}</span></b><i>${b.min >= 3000 ? "3000+" : b.min}</i></span>
    </div>`,
  ).join("");

  const ladder = $("#ladder");
  ladder.innerHTML = `${fill}${rungs}<div class="marker" id="marker" hidden><span id="markerLabel"></span></div>`;

  if (rating != null) {
    const marker = $("#marker");
    marker.hidden = false;
    $("#markerLabel").textContent = String(rating);
    marker.setAttribute("aria-label", `You are at ${rating}`);
    // Paint at the bottom first, then set the real position so the climb animates.
    requestAnimationFrame(() => requestAnimationFrame(() => marker.style.setProperty("--pos", String(pos(rating)))));
  }

  const note = $("#ladderNote");
  const user = state.profile?.user;
  if (!user) note.textContent = "Every account starts unrated. Your first rated contest puts you on the ladder.";
  else if (user.rating == null) note.textContent = "You're not on the ladder yet. One rated contest puts you there.";
  else if (user.maxRating != null)
    note.innerHTML = `Your best: <b style="color:${colorOf(user.maxRating)}">${user.maxRating}</b>, ${esc(bandOf(user.maxRating).name)}.`;
}

/** Tints the interface with the colour of your rank. */
export function applyAccent(): void {
  const rating = myRating();
  document.documentElement.style.setProperty("--accent", rating == null ? "var(--r-expert)" : colorOf(rating));
}
