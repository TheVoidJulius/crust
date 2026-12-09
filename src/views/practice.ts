import { api } from "../api/codeforces";
import { colorOf } from "../data/bands";
import { STARTER_TAGS, TAG_HELP } from "../data/tags";
import { $, esc } from "../lib/html";
import { MAX_LEVEL, MIN_LEVEL, pickProblems, targetLevel } from "../lib/practice";
import { myRating, state, update } from "../state";
import { problemRows, skeleton } from "./parts";

const currentLevel = () => state.practice.level ?? targetLevel(myRating());

export function setupPractice(): void {
  const step = (by: number) =>
    update((s) => (s.practice.level = Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, currentLevel() + by))));
  $("#lvlDown").addEventListener("click", () => step(-100));
  $("#lvlUp").addEventListener("click", () => step(100));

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
  const level = currentLevel();
  const profile = state.profile;

  const out = $<HTMLOutputElement>("#lvlOut");
  out.textContent = String(level);
  out.style.setProperty("--lvl", colorOf(level));
  $<HTMLButtonElement>("#lvlDown").disabled = level <= MIN_LEVEL;
  $<HTMLButtonElement>("#lvlUp").disabled = level >= MAX_LEVEL;

  const hide = $<HTMLInputElement>("#hideSolved");
  hide.checked = hideSolved && !!profile;
  hide.disabled = !profile;

  document
    .querySelectorAll<HTMLElement>("#tagFilters .chip")
    .forEach((c) => c.setAttribute("aria-pressed", String((c.dataset.tag || null) === tag)));
  $("#tagHelp").textContent = tag ? (TAG_HELP[tag] ?? "") : "Pick a topic to see what it means and practise just that.";

  const target = targetLevel(myRating());
  $("#practiceSub").textContent = profile
    ? level === target
      ? `Picked for ${profile.user.handle}: a little above your rating. Popular problems come first, since many solvers usually means a clear statement and fair tests.`
      : `Showing ${level}. Your suggested level is ${target}.`
    : "Popular problems at each difficulty. Enter your handle on the first tab to get a level picked for you and hide what you've solved.";

  const box = $("#problems");
  const id = ++renderId;
  if (!box.querySelector(".prow")) box.innerHTML = skeleton(8);
  try {
    const { problems, problemStatistics } = await api.problemset();
    if (id !== renderId) return; // a newer render started while we waited
    const picked = pickProblems(problems, problemStatistics, {
      level,
      tag,
      solved: hideSolved && profile ? profile.solved : new Set(),
    });
    box.innerHTML = picked.length
      ? problemRows(picked)
      : `<div class="empty"><p>No unsolved problems here${tag ? ` for ${esc(tag)}` : ""}. Nice work.</p><button type="button" class="btn quiet" id="harder">Try ${level + 100}</button></div>`;
    document.getElementById("harder")?.addEventListener("click", () => update((s) => (s.practice.level = Math.min(MAX_LEVEL, level + 100))));
  } catch (err) {
    if (id === renderId) box.innerHTML = `<p class="error">${esc(err instanceof Error ? err.message : err)}</p>`;
  }
}
