import "./styles.css";
import { current, setupRouter, whenShown } from "./router";
import { markGuideRead, savedHandle, state, subscribe } from "./state";
import { setupTheme } from "./theme";
import { loadHandle, renderClimb, setupClimb } from "./views/climb";
import { renderContests } from "./views/contests";
import { renderStarter } from "./views/home";
import { applyAccent, renderLadder } from "./views/ladder";
import { renderLearn } from "./views/learn";
import { startTicker } from "./views/parts";
import { renderPractice, setupPractice } from "./views/practice";

setupTheme();
setupClimb();
setupPractice();
renderLearn();
startTicker();

whenShown("practice", renderPractice);
whenShown("contests", renderContests);
whenShown("learn", markGuideRead);
// Re-draw the climb page on return, so steps done on other tabs are ticked off.
whenShown("climb", () => {
  if (state.profile) renderClimb();
});

// Re-render whatever depends on state whenever it changes.
subscribe(() => {
  applyAccent();
  renderLadder();
  renderClimb();
  if (!state.profile) renderStarter();
  if (current === "practice") renderPractice();
  if (current === "contests") renderContests();
});

renderLadder();
setupRouter();

const handle = savedHandle();
if (handle) {
  (document.getElementById("handleInput") as HTMLInputElement).value = handle;
  // If the saved handle no longer exists, fall back to the landing page.
  loadHandle(handle).then(() => {
    if (!state.profile) renderStarter();
  });
} else {
  renderStarter();
}
