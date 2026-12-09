import { BANDS, bandOf, colorOf, ladderPosition, rungHeights } from "../data/bands";
import { $, esc } from "../lib/html";
import { myRating, state } from "../state";

/** The rating ladder on the left of every page: the app's signature element. */
export function renderLadder(): void {
  const rating = myRating();
  const heights = rungHeights();
  const here = rating != null ? bandOf(rating) : null;

  const rungs = BANDS.map((b, i) => ({ b, h: heights[i] }))
    .reverse()
    .map(
      ({ b, h }) =>
        `<div class="rung${b === here ? " here" : ""}" style="--c:${b.color};--h:${h}px">
          <span><b>${b.name}</b></span><span><i>${b.min >= 3000 ? "3000+" : b.min}</i></span>
        </div>`,
    )
    .join("");

  const ladder = $("#ladder");
  ladder.innerHTML = `${rungs}<div class="marker" id="marker" style="bottom:0"><span id="markerLabel"></span></div>`;

  const marker = $("#marker");
  if (rating == null) {
    marker.hidden = true;
  } else {
    $("#markerLabel").textContent = `You: ${rating}`;
    // Two frames so the browser paints bottom:0 first and the climb animates.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        marker.style.bottom = `${ladderPosition(rating, heights) * 100}%`;
      }),
    );
  }

  const note = $("#ladderNote");
  const user = state.profile?.user;
  if (!user) note.textContent = "Every account starts unrated. Your first rated contest puts you on the ladder.";
  else if (user.rating == null) note.textContent = "Not on the ladder yet.";
  else
    note.innerHTML = `Best ever: <b style="color:${colorOf(user.maxRating)}">${user.maxRating}</b>, ${esc(user.maxRank ?? "")}.`;
}

/** Tints the whole interface with the colour of your rank. */
export function applyAccent(): void {
  const rating = myRating();
  const color = rating == null ? "#2F5BE0" : bandOf(rating).name === "Newbie" ? "#5E6B7E" : colorOf(rating);
  document.documentElement.style.setProperty("--accent", color);
}
