import { useSyncExternalStore } from "react";
export type { MessageKey } from "./en";
import { en, type MessageKey } from "./en";

/**
 * Crust's translations. English (en.ts) is the source; every other language is a file with the same
 * keys, and anything missing falls back to English. Codeforces' own terms (topic tags, rank names)
 * stay as Codeforces writes them.
 */

export const LANGUAGES = [
  { code: "en", name: "English" },
  { code: "hi", name: "हिन्दी" },
  { code: "ru", name: "Русский" },
  { code: "es", name: "Español" },
  { code: "zh", name: "中文" },
] as const;

export type Lang = (typeof LANGUAGES)[number]["code"];
/** A language's texts: the same keys as English, plus plural forms and data texts (verdicts, topics, paths). */
export type Messages = Partial<Record<MessageKey, string>> & Record<string, string>;

const loaders: Record<Exclude<Lang, "en">, () => Promise<{ default: Messages }>> = {
  hi: () => import("./hi"),
  ru: () => import("./ru"),
  es: () => import("./es"),
  zh: () => import("./zh"),
};

const KEY = "crust.lang";
const isLang = (s: unknown): s is Lang => LANGUAGES.some((l) => l.code === s);

let lang: Lang = "en";
let messages: Messages = en;
const listeners = new Set<() => void>();

/** The language saved in this browser, or the first of the browser's languages Crust speaks. */
export function preferredLang(): Lang {
  const saved = typeof localStorage === "undefined" ? null : localStorage.getItem(KEY);
  if (isLang(saved)) return saved;
  const wanted = typeof navigator === "undefined" ? [] : (navigator.languages ?? [navigator.language]);
  for (const w of wanted) {
    const base = w?.toLowerCase().split("-")[0];
    if (isLang(base)) return base;
  }
  return "en";
}

async function apply(next: Lang): Promise<void> {
  messages = next === "en" ? en : (await loaders[next]()).default;
  lang = next;
  formatters.clear();
  if (typeof document !== "undefined") document.documentElement.lang = next;
  listeners.forEach((fn) => fn());
}

/** Loads the preferred language before the app first draws, so there's no flash of English. */
export const setupLang = () => apply(preferredLang());

export async function setLang(next: Lang): Promise<void> {
  if (typeof localStorage !== "undefined") localStorage.setItem(KEY, next);
  await apply(next);
}

export const currentLang = () => lang;

export function useLang(): Lang {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => lang,
  );
}

type Vars = Record<string, string | number>;

function fill(text: string, vars?: Vars): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, name: string) =>
    name in vars ? (typeof vars[name] === "number" ? fmtNum(vars[name] as number) : String(vars[name])) : m,
  );
}

/** The text for a key in the current language, with {name} placeholders filled in. */
export function t(key: MessageKey, vars?: Vars): string {
  return fill(messages[key] ?? en[key], vars);
}

/**
 * Text that lives with its data (verdict help, path intros…): the English comes from the data file,
 * and other languages look it up by key.
 */
export function tx(key: string, english: string, vars?: Vars): string {
  return fill((messages as Record<string, string>)[key] ?? english, vars);
}

/**
 * Plurals: looks up "key.one", "key.few", "key.many" or "key.other" by the language's own rules
 * ({n} is the count).
 */
export function tn(key: string, n: number, vars?: Vars): string {
  const rule = new Intl.PluralRules(lang).select(n);
  const pick = (k: string) => (messages as Record<string, string>)[k] ?? (en as Record<string, string>)[k];
  const text = pick(`${key}.${rule}`) ?? pick(`${key}.other`) ?? key;
  return fill(text, { n, ...vars });
}

const formatters = new Map<string, Intl.DateTimeFormat | Intl.NumberFormat>();

/** A date formatter for the current language (cached). */
export function dateFmt(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const k = `d${JSON.stringify(options)}`;
  let f = formatters.get(k) as Intl.DateTimeFormat | undefined;
  if (!f) formatters.set(k, (f = new Intl.DateTimeFormat(lang === "en" ? undefined : lang, options)));
  return f;
}

export function fmtNum(n: number): string {
  let f = formatters.get("n") as Intl.NumberFormat | undefined;
  if (!f) formatters.set("n", (f = new Intl.NumberFormat(lang === "en" ? undefined : lang)));
  return f.format(n);
}
