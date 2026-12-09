export const TABS = ["climb", "practice", "contests", "learn"] as const;
export type Tab = (typeof TABS)[number];

const isTab = (t: string): t is Tab => (TABS as readonly string[]).includes(t);
const onShow = new Map<Tab, () => void>();

/** Runs `fn` every time a tab is shown, so data loads only when it's needed. */
export function whenShown(tab: Tab, fn: () => void): void {
  onShow.set(tab, fn);
}

export let current: Tab = "climb";

export function go(tab: string): void {
  if (!isTab(tab)) tab = "climb";
  current = tab as Tab;
  document.querySelectorAll<HTMLButtonElement>("nav [role=tab]").forEach((b) => {
    const selected = b.dataset.tab === tab;
    b.setAttribute("aria-selected", String(selected));
    b.tabIndex = selected ? 0 : -1;
  });
  document.querySelectorAll<HTMLElement>("main > section").forEach((s) => (s.hidden = s.id !== tab));
  history.replaceState(null, "", `#${tab}`);
  onShow.get(current)?.();
  window.scrollTo({ top: 0 });
}

export function setupRouter(): void {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>("nav [role=tab]")];
  buttons.forEach((b, i) => {
    b.addEventListener("click", () => go(b.dataset.tab!));
    // Arrow keys move between tabs, as the ARIA tabs pattern expects.
    b.addEventListener("keydown", (e) => {
      const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!step) return;
      const next = buttons[(i + step + buttons.length) % buttons.length];
      next.focus();
      go(next.dataset.tab!);
    });
  });
  document.querySelector(".brand")?.addEventListener("click", (e) => {
    e.preventDefault();
    go("climb");
  });
  go(location.hash.slice(1));
}
