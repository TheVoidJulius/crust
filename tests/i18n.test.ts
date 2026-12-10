// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { en } from "../src/i18n/en";
import es from "../src/i18n/es";
import hi from "../src/i18n/hi";
import ru from "../src/i18n/ru";
import zh from "../src/i18n/zh";
import { dateFmt, fmtNum, setLang, t, tn, tx } from "../src/i18n";

const LANGS = { hi, ru, es, zh };
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
/** "key.one" → "key" for plural keys. */
const base = (k: string) => k.replace(/\.(zero|one|two|few|many|other)$/, "");
const pluralBases = new Set(Object.keys(en).filter((k) => k.endsWith(".other")).map(base));
const isPlural = (k: string) => pluralBases.has(base(k)) && base(k) !== k;

describe("translations", () => {
  for (const [code, messages] of Object.entries(LANGS)) {
    describe(code, () => {
      const m = messages as Record<string, string>;
      it("translates every English text", () => {
        const missing = Object.keys(en).filter((k) => !isPlural(k) && !(k in m));
        expect(missing).toEqual([]);
      });
      it("has no keys English doesn't (other than data text)", () => {
        const data = /^(verdict|tag|path)\./;
        const extra = Object.keys(m).filter((k) => !(k in en) && !data.test(k) && !isPlural(k));
        expect(extra).toEqual([]);
      });
      it("keeps every placeholder", () => {
        const wrong = Object.keys(m)
          .filter((k) => k in en)
          .filter((k) => placeholders(m[k]).join() !== placeholders((en as Record<string, string>)[k]).join());
        expect(wrong).toEqual([]);
      });
      it("has every plural form the language uses", () => {
        const forms = new Intl.PluralRules(code).resolvedOptions().pluralCategories;
        const missing: string[] = [];
        for (const b of pluralBases) for (const f of forms) if (!(`${b}.${f}` in m)) missing.push(`${b}.${f}`);
        expect(missing).toEqual([]);
      });
      it("translates the data texts (verdicts, topics, paths)", () => {
        const needed = Object.keys(LANGS.ru).filter((k) => /^(verdict|tag|path)\./.test(k));
        expect(needed.filter((k) => !(k in m))).toEqual([]);
      });
    });
  }
});

describe("t and tn", () => {
  afterEach(() => setLang("en"));
  it("fills placeholders and formats numbers", () => {
    expect(t("cmp.vsTitle", { a: "x", b: "y" })).toBe("x vs y");
    expect(tn("climb.ratedRounds", 1)).toBe("1 rated round");
    expect(tn("climb.ratedRounds", 1234)).toBe(`${fmtNum(1234)} rated rounds`);
  });
  it("falls back to the data file's English", () => {
    expect(tx("tag.nothing-here", "Plain")).toBe("Plain");
  });
  it("switches language, plural rules and dates", async () => {
    await setLang("ru");
    expect(t("nav.practice")).toBe(ru["nav.practice"]);
    expect(tn("climb.ratedRounds", 1)).toMatch(/^1 /);
    expect(tn("climb.ratedRounds", 3)).toBe(ru["climb.ratedRounds.few"]!.replace("{n}", "3"));
    expect(tn("climb.ratedRounds", 5)).toBe(ru["climb.ratedRounds.many"]!.replace("{n}", "5"));
    expect(dateFmt({ month: "long" }).format(new Date(2026, 0, 5))).toBe("январь");
    expect(document.documentElement.lang).toBe("ru");
  });
});
