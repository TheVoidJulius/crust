import { VERDICTS } from "../data/verdicts";
import { $ } from "../lib/html";

export function renderLearn(): void {
  $("#verdictList").innerHTML = VERDICTS.map(
    (v) =>
      `<div${v.color ? ` style="--c:${v.color}"` : ""}><dt>${v.code === "WRONG_ANSWER" ? "Wrong answer on test N" : v.name}</dt><dd>${v.help}</dd></div>`,
  ).join("");
}
