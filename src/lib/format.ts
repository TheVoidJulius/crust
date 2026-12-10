import { fmtNum } from "../i18n";

/** A number in the current language's style: 1,234 or 1 234. */
export const fmt = (n: number) => fmtNum(n);
