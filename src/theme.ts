export type Theme = "day" | "night";

const KEY = "rungs.theme";
const media = window.matchMedia("(prefers-color-scheme: dark)");

function stored(): Theme | null {
  const t = localStorage.getItem(KEY);
  return t === "day" || t === "night" ? t : null;
}

export const currentTheme = (): Theme => (document.documentElement.dataset.theme as Theme) ?? "day";

function apply(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  const button = document.getElementById("themeToggle");
  if (button) {
    const other = theme === "day" ? "night" : "day";
    button.setAttribute("aria-label", `Switch to ${other} theme`);
    button.title = `Switch to ${other} theme`;
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "day" ? "#F3F5F8" : "#121A2B");
}

/** Day or night, remembered per browser. Follows the system setting until someone picks one. */
export function setupTheme(): void {
  apply(stored() ?? (media.matches ? "night" : "day"));
  media.addEventListener("change", (e) => {
    if (!stored()) apply(e.matches ? "night" : "day");
  });
  document.getElementById("themeToggle")?.addEventListener("click", () => {
    const next: Theme = currentTheme() === "day" ? "night" : "day";
    localStorage.setItem(KEY, next);
    apply(next);
  });
}
