import { languageById } from "../data/languages";

/** Your own starter code per language, kept in this browser. New problems open with it. */
const KEY = (language: string) => `crust.template.${language}`;
const store = () => (typeof localStorage === "undefined" ? null : localStorage);

export const myStarter = (language: string): string | null => store()?.getItem(KEY(language)) ?? null;

/** The code a problem starts with in a language: yours if you saved one, else Crust's. */
export const starterFor = (language: string): string => myStarter(language) ?? languageById(language).template;

/** True when this is starter code, yours or Crust's, so nothing was written yet. */
export const isStarter = (language: string, code: string): boolean =>
  code === languageById(language).template || code === myStarter(language);

export function saveStarter(language: string, code: string): void {
  if (code === languageById(language).template) store()?.removeItem(KEY(language));
  else store()?.setItem(KEY(language), code);
}
export const forgetStarter = (language: string) => store()?.removeItem(KEY(language));
