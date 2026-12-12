import { DEFAULT_LANGUAGE, languageById, LANGUAGES } from "../data/languages";
import { isStarter, starterFor } from "./templates";

/** One example: what goes into the program and what should come out. */
export interface TestCase {
  input: string;
  expected: string;
}

/** Everything Crust remembers about one problem you're working on. */
export interface Draft {
  language: string;
  /** Code per language, so switching languages never loses work. */
  code: Record<string, string>;
  tests: TestCase[];
  updatedAt: number;
}

/** The storage Crust reads and writes; localStorage in the app, a Map in tests. */
export interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const PREFIX = "crust.draft.";
/** The language a new problem opens in: whatever you used last. */
const LAST_LANGUAGE = "crust.lastLanguage";

export const draftKey = (problem: string) => PREFIX + problem;

export function newDraft(language: string): Draft {
  return { language: languageById(language).id, code: {}, tests: [{ input: "", expected: "" }], updatedAt: 0 };
}

/** The code shown for a language: what you wrote, or that language's starter code. */
export const codeFor = (draft: Draft, language = draft.language) =>
  draft.code[language] ?? starterFor(language);

function isDraft(value: unknown): value is Draft {
  const d = value as Draft;
  return (
    typeof d === "object" &&
    d !== null &&
    typeof d.language === "string" &&
    typeof d.code === "object" &&
    d.code !== null &&
    Array.isArray(d.tests)
  );
}

export function loadDraft(store: KeyValue, problem: string): Draft {
  const fallback = newDraft(store.getItem(LAST_LANGUAGE) ?? DEFAULT_LANGUAGE);
  const raw = store.getItem(draftKey(problem));
  if (!raw) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isDraft(parsed)) return fallback;
    return {
      language: languageById(parsed.language).id,
      code: Object.fromEntries(Object.entries(parsed.code).filter(([, v]) => typeof v === "string")),
      tests: parsed.tests
        .filter((t) => typeof t?.input === "string" && typeof t?.expected === "string")
        .map((t) => ({ input: t.input, expected: t.expected })),
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0,
    };
  } catch {
    return fallback;
  }
}

/** True when a draft holds nothing you typed, so there's nothing worth saving. */
export function isEmptyDraft(draft: Draft): boolean {
  const wroteCode = Object.entries(draft.code).some(([lang, code]) => !isStarter(lang, code));
  const wroteTests = draft.tests.some((t) => t.input.trim() || t.expected.trim());
  return !wroteCode && !wroteTests;
}

export function saveDraft(store: KeyValue, problem: string, draft: Draft, now = Date.now()): Draft {
  const saved = { ...draft, updatedAt: now };
  store.setItem(LAST_LANGUAGE, draft.language);
  if (isEmptyDraft(saved)) store.removeItem(draftKey(problem));
  else store.setItem(draftKey(problem), JSON.stringify(saved));
  return saved;
}

export const knownLanguage = (id: string) => LANGUAGES.some((l) => l.id === id);
