import { api, links } from "../api/codeforces";
import { colorOf } from "../data/bands";
import { STARTER_TAGS, TAG_HELP } from "../data/tags";
import { $, esc, fmt } from "../lib/html";
import { LEVELS, pickProblems, targetLevel, visibleTags } from "../lib/practice";
import { myRating, state, update } from "../state";

export function setupPractice(): void {
  const lvl = $<HTMLSelectElement>("#lvl");
  lvl.innerHTML = LEVELS.map((v) => `<option value="${v}">${v}</option>`).join("");
  lvl.addEventListener("change", () => update((s) => (s.practice.level = Number(lvl.value))));

  const hide = $<HTMLInputElement>("#hideSolved");
  hide.addEventListener("change", () => update((s) => (s.practice.hideSolved = hide.checked)));

  const filters = $("#tagFilters");
  filters.innerHTML = [
    `<button type="button" class="chip" data-tag="" aria-pressed="true">Any topic</button>`,
    ...STARTER_TAGS.map((t) => `<button type="button" class="chip" data-tag="${t}" aria-pressed="false">${t}</button>`),
  ].join("");
  filters.addEventListener("click", (e) => {
    const chip = (e.target as HTMLElement).closest<HTMLElement>(".chip");
    if (chip) update((s) => (s.practice.tag = chip.dataset.tag || null));
  });
}

let renderId = 0;

export async function renderPractice(): Promise<void> {
  const { tag, hideSolved } = state.practice;
  const level = state.practice.level ?? targetLevel(myRating());
  const profile = state.profile;

  $<HTMLSelectElement>("#lvl").value = String(level);
  $<HTMLInputElement>("#hideSolved").checked = hideSolved;
  document
    .querySelectorAll<HTMLElement>("#tagFilters .chip")
    .forEach((c) => c.setAttribute("aria-pressed", String((c.dataset.tag || null) === tag)));
  $("#tagHelp").textContent = tag ? (TAG_HELP[tag] ?? "") : "Pick a topic to see what it means and practise just that.";
  $("#practiceSub").textContent = profile
    ? `Rated ${level}, picked for ${profile.user.handle}. These are popular problems: many people solved them, so the statements are clear and the tests are fair.`
    : `Problems rated ${level}. Enter your handle on the first tab and Rungs will pick a level for you and hide what you've already solved.`;

  const box = $("#problems");
  const id = ++renderId;
  try {
    const { problems, problemStatistics } = await api.problemset();
    if (id !== renderId) return; // a newer render started while we waited
    const picked = pickProblems(problems, problemStatistics, {
      level,
      tag,
      solved: hideSolved && profile ? profile.solved : new Set(),
    });
    box.innerHTML = picked.length
      ? picked
          .map(
            (p) => `<a class="prob" style="--c:${colorOf(p.rating)}" href="${links.problem(p)}" target="_blank" rel="noopener">
              <span class="top"><span>${esc(p.key)}</span><b>${p.rating}</b></span>
              <h3>${esc(p.name)}</h3>
              <span class="tags">${visibleTags(p.tags).map(esc).join(", ") || "no tags"}</span>
              <span class="solved">Solved by ${fmt(p.solvedCount)} people</span>
            </a>`,
          )
          .join("")
      : `<p class="loading">No problems left here. Try another topic or one step up in difficulty.</p>`;
  } catch (err) {
    if (id === renderId) box.innerHTML = `<p class="error">${esc(err instanceof Error ? err.message : err)}</p>`;
  }
}
