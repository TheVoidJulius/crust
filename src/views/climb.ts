import { api, CodeforcesError, links } from "../api/codeforces";
import { bandOf, colorOf, nextBand, progressInBand } from "../data/bands";
import { verdictInfo, verdictName, verdictTone } from "../data/verdicts";
import { contestFit, upcoming } from "../lib/contests";
import { firstSteps, nextStep, showFirstSteps, stepsDone, type Step } from "../lib/firstSteps";
import { $, esc, fmt, plural } from "../lib/html";
import { pickProblems, targetLevel } from "../lib/practice";
import { commonestMiss, solvedByRating, solvedKeys, verdictCounts } from "../lib/stats";
import { go } from "../router";
import { readGuide, saveHandle, state, update } from "../state";
import { ratingChart } from "./chart";
import { countdownEl, problemRows, skeleton } from "./parts";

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

let loading = false;

export async function loadHandle(handle: string): Promise<void> {
  if (!handle || loading) return;
  loading = true;
  const submit = $<HTMLButtonElement>("#handleForm button");
  submit.disabled = true;
  showStatus(`<p class="status-line">Looking up ${esc(handle)}…</p>`);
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
      `<p class="error" role="alert">${
        /not found/i.test(message)
          ? `There's no Codeforces account called “${esc(handle)}”. Check the spelling; handles aren't case-sensitive.`
          : esc(message)
      }</p>`,
    );
  } finally {
    loading = false;
    submit.disabled = false;
  }
}

/** Picks a real Pupil-level participant from the latest finished Div. 3 round. */
async function loadSampleHandle(): Promise<void> {
  showStatus(`<p class="status-line">Finding a sample handle…</p>`);
  try {
    const contests = await api.contests();
    const div3 = contests
      .filter((c) => c.phase === "FINISHED" && /div\. 3/i.test(c.name))
      .sort((a, b) => (b.startTimeSeconds ?? 0) - (a.startTimeSeconds ?? 0))[0];
    if (!div3) throw new CodeforcesError("Couldn't find a recent Div. 3 round to pick a sample from.");
    const pool = (await api.ratingChanges(div3.id)).filter((c) => c.newRating >= 1150 && c.newRating < 1400);
    if (!pool.length) throw new CodeforcesError("Couldn't find a sample handle right now. Try typing one instead.");
    const pick = pool[Math.floor(Math.random() * pool.length)].handle;
    $<HTMLInputElement>("#handleInput").value = pick;
    await loadHandle(pick);
  } catch (err) {
    showStatus(`<p class="error" role="alert">${esc(err instanceof Error ? err.message : err)}</p>`);
  }
}

export function signOut(): void {
  saveHandle(null);
  update((s) => {
    s.profile = null;
    s.practice.level = null;
  });
  const input = $<HTMLInputElement>("#handleInput");
  input.value = "";
  input.focus();
}

function nextStepText(rating: number | null, rated: number): string {
  if (rating == null) {
    return "You haven't played a rated contest yet. Join any Div. 4, Div. 3 or Educational round to get your first rating.";
  }
  const next = nextBand(rating);
  if (!next) return "You're at the top of the ladder.";
  const early = rated < 6 ? " Your first six rated rounds move your rating faster, so keep going." : "";
  const tip =
    rating < 1400
      ? "Solving A and B quickly in Div. 3 and Div. 4 rounds is the fastest way up."
      : "Solving one more problem per round than usual will get you there.";
  return `<strong>${next.min - rating} points</strong> to ${next.name}. ${tip}${early}`;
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
  who.innerHTML = `<span class="handle-name">${esc(user.handle)}</span><button type="button" id="switch">Switch</button>`;
  $("#switch").addEventListener("click", signOut);

  const band = rating != null ? bandOf(rating) : null;
  const next = rating != null ? nextBand(rating) : null;
  const last = history[history.length - 1];
  const delta = last ? last.newRating - last.oldRating : null;

  const byRating = solvedByRating(subs);
  const maxCount = Math.max(1, ...byRating.map((r) => r.count));
  const verdicts = verdictCounts(subs).slice(0, 5);
  const miss = commonestMiss(subs);
  const missInfo = miss ? verdictInfo(miss) : undefined;
  const progress = { hasSolved: solved.size > 0, hasRated: history.length > 0, readGuide: readGuide() };
  const newcomer = showFirstSteps(progress);

  el.innerHTML = `
    <div class="status">
      <div>
        <div class="rank-name">${band ? band.name : "Unrated"}</div>
        ${
          rating != null
            ? `<div class="rank-num">${rating}${
                delta != null ? `<span class="delta ${delta >= 0 ? "up" : "down"}">${delta >= 0 ? "+" : "−"}${Math.abs(delta)} last round</span>` : ""
              }</div>`
            : ""
        }
      </div>
      <p class="togo">${nextStepText(rating, history.length)}</p>
      ${
        rating != null && band && next
          ? `<div class="progress" aria-label="${Math.round(progressInBand(rating) * 100)}% of the way to ${next.name}">
              <div class="progress-bar"><div style="--p:${progressInBand(rating)}"></div></div>
              <div class="progress-ends"><span>${band.name} ${band.min}</span><span style="color:${next.color}">${next.name} ${next.min}</span></div>
            </div>`
          : ""
      }
    </div>

    ${newcomer ? checklist(firstSteps(progress), user.handle, solved.size) : ""}

    <div class="next-up">
      <div>
        <div class="block-head"><h3>Solve these next</h3><button type="button" class="link" data-go="practice">More problems</button></div>
        <div id="nextProblems">${skeleton(3)}</div>
      </div>
      <div>
        <div class="block-head"><h3>Your next rated round</h3><button type="button" class="link" data-go="contests">All contests</button></div>
        <div id="nextContest">${skeleton(1)}</div>
      </div>
    </div>

    ${
      history.length
        ? `<div class="chart-wrap">
            <div class="block-head"><h3>Rating over time</h3><span class="sub" style="margin:0">${plural(history.length, "rated round")}</span></div>
            ${ratingChart(history)}
          </div>`
        : ""
    }

    ${subs.length ? `<div class="stats">
      <div>
        <h3>Solved by difficulty</h3>
        <p class="sub" style="margin:4px 0 14px">${plural(solved.size, "problem")} solved. Aim to fill the row just above your rating.</p>
        <div class="bars">${
          byRating.length
            ? byRating
                .map(
                  ({ rating: r, count }) =>
                    `<div class="bar" style="--c:${colorOf(r)}"><span>${r}</span><div style="width:${(count / maxCount) * 100}%"></div><span>${count}</span></div>`,
                )
                .join("")
            : `<p class="empty">Nothing solved yet. Your first accepted problem will show up here.</p>`
        }</div>
      </div>
      <div>
        <h3>How your submissions went</h3>
        <p class="sub" style="margin:4px 0 8px">${plural(subs.length, "submission")} in total.</p>
        ${verdicts
          .map(
            ({ verdict, count }) =>
              `<div class="verd"><span class="v ${verdictTone(verdict)}">${verdictName(verdict)}</span><span class="mono">${fmt(count)}</span></div>`,
          )
          .join("")}
        ${missInfo ? `<p class="tip"><b>Most common miss: ${missInfo.name.toLowerCase()}.</b> ${missInfo.help}</p>` : ""}
      </div>
    </div>` : ""}`;

  el.querySelectorAll<HTMLElement>("[data-go]").forEach((b) => b.addEventListener("click", () => go(b.dataset.go!)));
  fillNextUp(rating, solved);
}

async function fillNextUp(rating: number | null, solved: Set<string>): Promise<void> {
  const handle = state.profile?.user.handle;
  const stillHere = () => state.profile?.user.handle === handle;

  api
    .problemset()
    .then(({ problems, problemStatistics }) => {
      if (!stillHere()) return;
      const picks = pickProblems(problems, problemStatistics, { level: targetLevel(rating), solved, limit: 3 });
      const box = document.getElementById("nextProblems");
      if (box) box.innerHTML = picks.length ? problemRows(picks, { compact: true }) : `<p class="empty">You've solved the popular ones at this level. Try one step harder on the Practice tab.</p>`;
    })
    .catch((err) => {
      const box = document.getElementById("nextProblems");
      if (box) box.innerHTML = `<p class="error">${esc(err.message)}</p>`;
    });

  api
    .contests()
    .then((all) => {
      if (!stillHere()) return;
      const c = upcoming(all).find((x) => contestFit(x, rating).level === "counts");
      const box = document.getElementById("nextContest");
      if (!box) return;
      box.innerHTML = c
        ? `<div class="next-contest">
            <div class="when">${new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(new Date(c.startTimeSeconds! * 1000))}</div>
            <h3>${esc(c.name)}</h3>
            ${countdownEl(c.startTimeSeconds!)}
            <a class="btn" href="${links.contestRegistration(c.id)}" target="_blank" rel="noopener">Register</a>
          </div>`
        : `<p class="empty">No rated round for your level is scheduled yet. New ones usually appear a week or two ahead.</p>`;
    })
    .catch((err) => {
      const box = document.getElementById("nextContest");
      if (box) box.innerHTML = `<p class="error">${esc(err.message)}</p>`;
    });
}

const STEP_TEXT: Record<Step["id"], { todo: string; done: string; action?: string }> = {
  account: { todo: "", done: "Done. Codeforces knows you as {handle}." },
  solve: {
    todo: "Pick one from the list below. Read the statement, try the examples on your own computer, then submit. Watermelon is most people's first.",
    done: "Done. {solved} solved so far.",
    action: `<a class="btn" href="https://codeforces.com/problemset/problem/4/A" target="_blank" rel="noopener">Open Watermelon</a>`,
  },
  guide: {
    todo: "A few minutes on how a round goes and what the judge's verdicts mean.",
    done: "Done. Come back to it any time from the Learn tab.",
    action: `<button type="button" class="btn quiet" data-go="learn">Read the guide</button>`,
  },
  round: {
    todo: "Register for a Div. 3 or Div. 4 round; they're written for people starting out. Solving even one problem gets you on the ladder.",
    done: "Done. You're on the ladder.",
    action: `<button type="button" class="btn quiet" data-go="contests">See rounds for you</button>`,
  },
};

/** "Your first steps": shown to new accounts in place of empty charts. */
function checklist(steps: Step[], handle: string, solved: number): string {
  const current = nextStep(steps);
  const done = stepsDone(steps);
  return `<section class="first-steps" aria-labelledby="fs-title">
    <div class="block-head">
      <h3 id="fs-title">Your first steps</h3>
      <span class="fs-count">${done} of ${steps.length} done</span>
    </div>
    <div class="progress-bar fs-bar"><div style="--p:${done / steps.length}"></div></div>
    <ol class="checklist">${steps
      .map((step) => {
        const t = STEP_TEXT[step.id];
        const isCurrent = step === current;
        const body = step.done
          ? t.done.replace("{handle}", `<b>${esc(handle)}</b>`).replace("{solved}", plural(solved, "problem"))
          : t.todo;
        return `<li class="${step.done ? "done" : isCurrent ? "current" : "todo"}">
          <span class="tick" aria-hidden="true">${step.done ? "✓" : ""}</span>
          <div>
            <h4>${step.title}<span class="sr">${step.done ? " (done)" : ""}</span></h4>
            ${isCurrent || step.done ? `<p>${body}</p>` : ""}
            ${isCurrent && t.action ? `<div class="fs-action">${t.action}</div>` : ""}
          </div>
        </li>`;
      })
      .join("")}</ol>
  </section>`;
}
