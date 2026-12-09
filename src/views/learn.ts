import { VERDICTS } from "../data/verdicts";
import { $ } from "../lib/html";

export function renderLearn(): void {
  $("#verdictList").innerHTML = VERDICTS.map(
    (v) => `<div><dt><span class="v ${v.tone}">${v.sample}</span></dt><dd>${v.help}</dd></div>`,
  ).join("");
}
