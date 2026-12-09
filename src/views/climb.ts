import { api, CodeforcesError } from "../api/codeforces";
import { bandOf, colorOf, nextBand } from "../data/bands";
import { verdictInfo, verdictName } from "../data/verdicts";
import { $, esc, fmt, plural } from "../lib/html";
import { commonestMiss, solvedByRating, solvedKeys, verdictCounts } from "../lib/stats";
import { saveHandle, state, update } from "../state";
import { go } from "../router";
import { ratingChart } from "./chart";

export function setupClimb(): void {
  $<HTMLFormElement>("#handleForm").addEventListener("submit", (e) => {
    e.preventDefault();
    loadHandle($<HTMLInputElement>("#handleInput").value.trim());
  });
  $("#demo").addEventListener("click", loadSampleHandle);
}

function showStatus(html: string): void {
  $("#handleError").innerHTML = html;
}

export async function loadHandle(handle: string): Promise<void> {
  if (!handle) return;
  showStatus(`<p class="loading">Looking up ${esc(handle)}…</p>`);
  try {
    const user = await api.userInfo(handle);
    const [history, subs] = await Promise.all([api.userRating(user.handle), api.userStatus(user.handle)]);
    saveHandle(user.handle);
    showStatus("");
    update((s) => {
      s.profile = { user, history, subs, solved: solvedKeys(subs) };
      s.practice.level = null;
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    showStatus(
      `<p class="error">${
        /not found/i.test(message)
          ? `There's no Codeforces account called “${esc(handle)}”. Check the spelling; handles aren't case-sensitive.`
          : esc(message)
      }</p>`,
    );
  }
}

/** Picks a real Pupil-level participant from the latest finished Div. 3 round. */
async function loadSampleHandle(): Promise<void> {
  showStatus(`<p class="loading">Finding a sample handle…</p>`);
  try {
    const contests = await api.contests();
    const div3 = contests
      .filter((c) => c.phase === "FINISHED" && /div\. 3/i.test(c.name))
      .sort((a, b) => (b.startTimeSeconds ?? 0) - (a.startTimeSeconds ?? 0))[0];
    if (!div3) throw new CodeforcesError("Couldn't find a recent Div. 3 round to pick a sample from.");
    const pool = (await api.ratingChanges(div3.id)).filter((c) => c.newRating >= 1150 && c.newRating < 1400);
    if (!pool.length) throw new CodeforcesError("Couldn't find a sample handle right now. Try typing one instead.");
    await loadHandle(pool[Math.floor(Math.random() * pool.length)].handle);
  } catch (err) {
    showStatus(`<p class="error">${esc(err instanceof Error ? err.message : err)}</p>`);
  }
}

export function signOut(): void {
  saveHandle(null);
  update((s) => {
    s.profile = null;
    s.practice.level = null;
  });
}

function nextStepText(rating: number | null): string {
  if (rating == null) {
    return "You haven't played a rated contest yet. Join any Div. 4, Div. 3 or Educational round to get your first rating.";
  }
  const next = nextBand(rating);
  if (!next) return "You're at the top of the ladder.";
  const tip =
    rating < 1400
      ? "Solving A and B quickly in Div. 3 and Div. 4 rounds is the fastest way up."
      : "Getting one more problem per round than usual will get you there.";
  return `<strong>${next.min - rating} points</strong> to ${next.name}. ${tip}`;
}

export function renderClimb(): void {
  const profile = state.profile;
  const who = $("#who");
  $("#welcome").hidden = !!profile;
  const el = $("#profile");
  el.hidden = !profile;

  if (!profile) {
    who.innerHTML = "";
    el.innerHTML = "";
    return;
  }

  const { user, history, subs, solved } = profile;
  const rating = user.rating ?? null;
  who.innerHTML = `<span style="color:${colorOf(rating)}">${esc(user.handle)}</span><button type="button" id="switch">Switch</button>`;
  $("#switch").addEventListener("click", signOut);

  const byRating = solvedByRating(subs);
  const maxCount = Math.max(1, ...byRating.map((r) => r.count));
  const verdicts = verdictCounts(subs).slice(0, 5);
  const miss = commonestMiss(subs);
  const missInfo = miss ? verdictInfo(miss) : undefined;

  el.innerHTML = `
    <div class="status">
      <div><div class="rank">${rating != null ? bandOf(rating).name : "Unrated"}</div><div class="num">${rating ?? "–"}</div></div>
      <p class="togo">${nextStepText(rating)}</p>
    </div>
    <div class="panel">
      <h3>Rating over time</h3>
      <p class="sub tight">${
        history.length ? `${plural(history.length, "rated contest")} so far.` : "Your graph starts after your first rated contest."
      }</p>
      <div id="chart"></div>
    </div>
    <div class="block grid2">
      <div class="panel">
        <h3>Solved by difficulty</h3>
        <p class="sub tight">${plural(solved.size, "problem")} solved. Aim to fill the row just above your rating.</p>
        <div class="bars">${
          byRating.length
            ? byRating
                .map(
                  ({ rating: r, count }) =>
                    `<div class="bar" style="--c:${colorOf(r)}"><span class="mono">${r}</span><div style="width:${(count / maxCount) * 100}%"></div><span class="mono">${count}</span></div>`,
                )
                .join("")
            : `<p class="hint">Nothing solved yet. <button type="button" data-go="practice">Pick a first problem</button></p>`
        }</div>
      </div>
      <div class="panel">
        <h3>How your submissions went</h3>
        <p class="sub tight">${plural(subs.length, "submission")} in total.</p>
        ${verdicts
          .map(
            ({ verdict, count }) =>
              `<div class="verd"><span${verdict === "OK" ? ' class="ok"' : ""}>${verdictName(verdict)}</span><span class="mono">${fmt(count)}</span></div>`,
          )
          .join("")}
        ${missInfo ? `<p class="hint"><b>Most common miss: ${missInfo.name.toLowerCase()}.</b> ${missInfo.help}</p>` : ""}
      </div>
    </div>
    <div class="block actions">
      <button type="button" class="btn" data-go="practice">Find problems for me</button>
      <button type="button" class="btn ghost" data-go="contests">See contests I can join</button>
    </div>`;

  $("#chart", el).innerHTML = ratingChart(history);
  el.querySelectorAll<HTMLElement>("[data-go]").forEach((b) => b.addEventListener("click", () => go(b.dataset.go!)));
}
