import { api } from "../api/codeforces";
import { divisionOf, upcoming } from "../lib/contests";
import { $, esc } from "../lib/html";
import { pickProblems } from "../lib/practice";
import { contestRow, problemRows, skeleton } from "./parts";

/**
 * The landing page is useful before anyone types a handle: the next round made for
 * newcomers, and three easy, popular problems to try first.
 */
export function renderStarter(): void {
  const box = $("#starter");
  if (box.childElementCount) return; // already drawn; contests and problems don't change per person
  box.innerHTML = `
    <div>
      <h3>Next round for newcomers</h3>
      <p class="sub">Div. 3 and Div. 4 rounds are written for people starting out.</p>
      <div id="starterContest">${skeleton(1)}</div>
    </div>
    <div>
      <h3>Three problems to start with</h3>
      <p class="sub">Short, friendly problems that thousands of people have solved.</p>
      <div id="starterProblems">${skeleton(3)}</div>
    </div>`;

  api
    .contests()
    .then((all) => {
      const c = upcoming(all).find((x) => {
        const d = divisionOf(x.name);
        return d?.below != null && d.below <= 1600;
      });
      $("#starterContest").innerHTML = c
        ? `<div class="clist">${contestRow(c, undefined)}</div>`
        : `<p class="empty">None scheduled yet. Check the Contests tab for every upcoming round.</p>`;
    })
    .catch((err) => ($("#starterContest").innerHTML = `<p class="error">${esc(err.message)}</p>`));

  api
    .problemset()
    .then(({ problems, problemStatistics }) => {
      $("#starterProblems").innerHTML = problemRows(pickProblems(problems, problemStatistics, { level: 800, limit: 3 }), {
        compact: true,
      });
    })
    .catch((err) => ($("#starterProblems").innerHTML = `<p class="error">${esc(err.message)}</p>`));
}
