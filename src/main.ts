import "./styles.css";
import { current, setupRouter, whenShown } from "./router";
import { savedHandle, subscribe } from "./state";
import { loadHandle, renderClimb, setupClimb } from "./views/climb";
import { renderContests } from "./views/contests";
import { applyAccent, renderLadder } from "./views/ladder";
import { renderLearn } from "./views/learn";
import { renderPractice, setupPractice } from "./views/practice";

setupClimb();
setupPractice();
renderLearn();

whenShown("practice", renderPractice);
whenShown("contests", renderContests);

// Re-render whatever depends on state whenever it changes.
subscribe(() => {
  applyAccent();
  renderLadder();
  renderClimb();
  if (current === "practice") renderPractice();
  if (current === "contests") renderContests();
});

renderLadder();
setupRouter();

const handle = savedHandle();
if (handle) loadHandle(handle);
