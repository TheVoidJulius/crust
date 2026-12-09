import { api } from "../api/codeforces";
import { upcoming } from "../lib/contests";
import { $, esc } from "../lib/html";
import { myRating } from "../state";
import { contestRow, skeleton } from "./parts";

export async function renderContests(): Promise<void> {
  const box = $("#contestList");
  if (!box.querySelector(".crow")) box.innerHTML = skeleton(4);
  try {
    const list = upcoming(await api.contests());
    const rating = myRating();
    box.innerHTML = list.length
      ? list.map((c) => contestRow(c, rating)).join("")
      : `<p class="empty">No contests are scheduled right now. New rounds usually appear a week or two ahead.</p>`;
  } catch (err) {
    box.innerHTML = `<p class="error">${esc(err instanceof Error ? err.message : err)}</p>`;
  }
}
