import { api, links } from "../api/codeforces";
import { $, esc } from "../lib/html";
import { contestFit, countdown, durationText, upcoming, type FitLevel } from "../lib/contests";
import { myRating } from "../state";

const FIT_COLOR: Record<FitLevel, string> = {
  counts: "var(--ok)",
  practice: "#9AA3B2",
  closed: "var(--bad)",
  unknown: "#9AA3B2",
};

let timer: number | undefined;

export async function renderContests(): Promise<void> {
  const box = $("#contestList");
  try {
    const list = upcoming(await api.contests());
    if (!list.length) {
      box.innerHTML = `<p class="loading">No contests are scheduled right now. New rounds usually appear a week or two ahead.</p>`;
      return;
    }
    const when = new Intl.DateTimeFormat(undefined, {
      weekday: "long",
      day: "numeric",
      month: "long",
      hour: "numeric",
      minute: "2-digit",
    });
    const rating = myRating();
    box.innerHTML = list
      .map((c) => {
        const fit = contestFit(c, rating);
        return `<article class="contest">
          <div>
            <h3>${esc(c.name)}</h3>
            <div class="when">${when.format(new Date(c.startTimeSeconds! * 1000))}, ${durationText(c.durationSeconds)}</div>
          </div>
          <div class="right">
            <div class="count" data-start="${c.startTimeSeconds}"></div>
            <a href="${links.contestRegistration(c.id)}" target="_blank" rel="noopener">Register</a>
          </div>
          <div class="fit" style="--c:${FIT_COLOR[fit.level]}"><span class="dot"></span><span>${fit.text}</span></div>
        </article>`;
      })
      .join("");

    const tick = () =>
      box.querySelectorAll<HTMLElement>(".count").forEach((el) => {
        el.textContent = countdown(Number(el.dataset.start) - Date.now() / 1000);
      });
    tick();
    clearInterval(timer);
    timer = window.setInterval(tick, 1000);
  } catch (err) {
    box.innerHTML = `<p class="error">${esc(err instanceof Error ? err.message : err)}</p>`;
  }
}
