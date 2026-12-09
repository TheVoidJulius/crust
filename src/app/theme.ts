import { useSyncExternalStore } from "react";
import { read, write } from "./storage";

export type Theme = "day" | "night";

const media = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set<() => void>();

const stored = (): Theme | null => {
  const t = read("theme");
  return t === "day" || t === "night" ? t : null;
};

function apply(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "day" ? "#F3F5F8" : "#121A2B");
  listeners.forEach((fn) => fn());
}

/** Follows the system setting until someone picks a theme, then remembers their pick. */
export function setupTheme(): void {
  apply(stored() ?? (media.matches ? "night" : "day"));
  media.addEventListener("change", (e) => {
    if (!stored()) apply(e.matches ? "night" : "day");
  });
}

const current = (): Theme => (document.documentElement.dataset.theme === "night" ? "night" : "day");

export function toggleTheme(): void {
  const next: Theme = current() === "day" ? "night" : "day";
  write("theme", next);
  apply(next);
}

export function useTheme(): Theme {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    current,
  );
}
