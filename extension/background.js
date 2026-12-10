// The extension's background worker. It does two things for Crust, both with your own
// Codeforces login: fetch a problem's statement, and submit code through Codeforces' own
// submit page. It never sees or stores your password.
import { pickLanguage } from "./lib/languages.js";
import { checkRequest } from "./lib/validate.js";

const CF = "https://codeforces.com";
const NOT_LOGGED_IN = "You're not logged in to Codeforces in this browser. Log in on codeforces.com, then submit again.";

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // Only the bridge script running in a tab may ask for things.
  if (sender.id !== chrome.runtime.id || !sender.tab) return false;
  handle(msg, sender.tab).then(
    (data) => sendResponse({ ok: true, data }),
    (err) => sendResponse({ ok: false, error: String(err?.message ?? err) }),
  );
  return true; // the answer comes later
});

async function handle(msg, crustTab) {
  const req = checkRequest(msg);
  if (req.type === "ping") return { version: chrome.runtime.getManifest().version };
  if (req.type === "problem") return getProblem(req);
  return submit(req, crustTab);
}

/** Tells the Crust page how a submission is going, so it can say what to do. */
function progress(crustTab, stage) {
  chrome.tabs.sendMessage(crustTab.id, { crust: "progress", stage }).catch(() => {});
}

async function focusTab(tab) {
  await chrome.tabs.update(tab.id, { active: true });
  if (tab.windowId != null) await chrome.windows.update(tab.windowId, { focused: true }).catch(() => {});
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Statements ----------

async function getProblem({ contestId, index }) {
  const url = `${CF}/contest/${contestId}/problem/${index}`;
  try {
    const res = await fetch(url, { credentials: "include" });
    const html = await res.text();
    if (res.ok && html.includes('class="problem-statement"')) return { url, html };
  } catch {
    // Fall through to reading the page in a tab.
  }
  // Codeforces sometimes answers plain requests with a browser check; a real tab passes it.
  return withTab(url, async (tabId) => {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => document.querySelector(".problem-statement")?.outerHTML ?? null,
    });
    if (!result) throw new Error("Couldn't read the statement from Codeforces. Open the problem there instead.");
    return { url, html: result };
  });
}

// ---------- Submitting ----------

async function submit({ contestId, index, language, source }, crustTab) {
  // Opened in front, right beside Crust: Codeforces' anti-bot check runs while you can see it
  // (it often passes by itself when the tab is visible), and the tab closes once you've submitted.
  const tab = await chrome.tabs.create({
    url: `${CF}/contest/${contestId}/submit`,
    active: true,
    index: crustTab.index + 1,
    openerTabId: crustTab.id,
    windowId: crustTab.windowId,
  });
  const tabId = tab.id;
  let keepTab = false;
  try {
    await pageLoaded(tabId);
    if (/\/enter/.test((await chrome.tabs.get(tabId)).url ?? "")) throw new Error(NOT_LOGGED_IN);

    const [{ result: page }] = await chrome.scripting.executeScript({ target: { tabId }, func: readSubmitPage });
    if (page.challenge) {
      keepTab = true;
      await focusTab(tab);
      throw new Error("Codeforces wants to check you're a person. Finish the check in the tab that just opened, then submit again.");
    }
    if (!page.handle) throw new Error(NOT_LOGGED_IN);
    if (!page.hasForm) throw new Error(`Codeforces isn't taking submissions for contest ${contestId} right now.`);
    if (page.indices.length && !page.indices.includes(index)) {
      throw new Error(`Problem ${index} isn't in contest ${contestId}'s submit list.`);
    }
    const programTypeId = pickLanguage(page.languages, language);
    if (!programTypeId) throw new Error("Codeforces doesn't offer this language for this problem.");
    const compiler = page.languages.find((l) => l.id === programTypeId)?.name ?? "";
    const done = () => ({ handle: page.handle, compiler, submittedAt: Math.floor(Date.now() / 1000) - 5 });
    const fill = (press) =>
      chrome.scripting.executeScript({
        target: { tabId },
        world: "MAIN", // the page's own editor has to be filled in, not just the hidden text box
        func: fillAndSubmit,
        args: [index, programTypeId, source, press],
      });

    // An anti-bot check on the form is yours to complete: fill everything in, show you the
    // tab, and wait for you to press Submit there. The extension never answers it itself.
    if (page.antiBot) {
      await fill(false);
      return await handOver(tab, crustTab, done);
    }

    const navigated = pageLoaded(tabId, { afterNavigation: true });
    await fill(true);
    await Promise.race([navigated, sleep(20000)]);

    // Success takes you to your submissions; staying on the submit page means it was refused.
    if (/\/submit/.test((await chrome.tabs.get(tabId)).url ?? "")) {
      const [{ result: errors }] = await chrome.scripting.executeScript({ target: { tabId }, func: readErrors });
      if (/anti-?bot|verification|captcha|robot/i.test(errors)) {
        // The check only showed up on submitting. Fill the form in again and hand it over.
        await fill(false);
        return await handOver(tab, crustTab, done);
      }
      throw new Error(errors || "Codeforces didn't accept the submission. Try submitting on codeforces.com.");
    }
    await focusTab(crustTab).catch(() => {});
    return done();
  } catch (err) {
    if (err instanceof HandedOver) keepTab = err.keepTab;
    throw err;
  } finally {
    if (!keepTab) chrome.tabs.remove(tabId).catch(() => {});
  }
}

class HandedOver extends Error {
  constructor(message, keepTab) {
    super(message);
    this.keepTab = keepTab;
  }
}

/** Shows you the filled-in Codeforces tab and waits until you've submitted from it. */
async function handOver(tab, crustTab, done) {
  progress(crustTab, "verify");
  await focusTab(tab);
  try {
    await submittedByYou(tab.id);
  } catch (err) {
    // Leave the tab open if it's still there, so nothing you typed is lost.
    throw new HandedOver(err.message, true);
  }
  await focusTab(crustTab).catch(() => {});
  return done();
}

/** Resolves when the tab leaves the submit page (Codeforces shows your submissions). */
function submittedByYou(tabId) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => finish(new Error("Stopped waiting after 5 minutes. If you did submit, the verdict is on Codeforces.")),
      5 * 60_000,
    );
    const updated = (id, info, t) => {
      if (id !== tabId || info.status !== "complete") return;
      if (!/\/submit/.test(t.url ?? "")) finish();
    };
    const closed = (id) => id === tabId && finish(new Error("The Codeforces tab was closed before submitting."));
    function finish(err) {
      clearTimeout(timer);
      chrome.tabs.onUpdated.removeListener(updated);
      chrome.tabs.onRemoved.removeListener(closed);
      err ? reject(err) : resolve();
    }
    chrome.tabs.onUpdated.addListener(updated);
    chrome.tabs.onRemoved.addListener(closed);
  });
}

/** Runs in the submit page: what's on it, and who's logged in. */
function readSubmitPage() {
  const languages = document.querySelector('select[name="programTypeId"]');
  const indices = document.querySelector('select[name="submittedProblemIndex"]');
  const profile = document.querySelector('.lang-chooser a[href^="/profile/"], #header a[href^="/profile/"]');
  return {
    challenge: /just a moment|checking your browser|verify you are human/i.test(document.title + " " + document.body.innerText.slice(0, 400)),
    hasForm: Boolean(languages && document.querySelector('textarea[name="source"], #sourceCodeTextarea')),
    languages: languages ? [...languages.options].map((o) => ({ id: o.value, name: o.textContent.trim() })) : [],
    indices: indices ? [...indices.options].map((o) => o.value).filter(Boolean) : [],
    handle: profile ? profile.textContent.trim() : null,
    // Cloudflare Turnstile, reCAPTCHA or hCaptcha on the form itself.
    antiBot: Boolean(
      document.querySelector(
        '.cf-turnstile, [name="cf-turnstile-response"], iframe[src*="challenges.cloudflare.com"], .g-recaptcha, iframe[src*="recaptcha"], .h-captcha, iframe[src*="hcaptcha"]',
      ),
    ),
  };
}

/** Runs in the submit page's own context: fills in the form, and presses Submit if asked. */
function fillAndSubmit(index, programTypeId, source, press) {
  const choose = (el, value) => {
    if (!el) return;
    el.value = value;
    el.dispatchEvent(new Event("change", { bubbles: true }));
  };
  choose(document.querySelector('select[name="submittedProblemIndex"]'), index);
  choose(document.querySelector('select[name="programTypeId"]'), programTypeId);
  const textarea = document.querySelector('#sourceCodeTextarea, textarea[name="source"]');
  textarea.value = source;
  // Codeforces may show its own code editor over the text box; fill that in too.
  try {
    if (window.ace && document.getElementById("editor")) window.ace.edit("editor").setValue(source, -1);
  } catch {
    // The text box alone is enough when the editor is switched off.
  }
  const form = textarea.closest("form");
  if (!press) {
    // Put the check (or, failing that, the Submit button) where you can see it.
    const check = document.querySelector(
      '.cf-turnstile, iframe[src*="challenges.cloudflare.com"], .g-recaptcha, .h-captcha, input[type="submit"]',
    );
    (check ?? textarea).scrollIntoView({ block: "center" });
    return;
  }
  const button = form?.querySelector('input[type="submit"], button[type="submit"]');
  if (button) button.click();
  else form?.requestSubmit();
}

/** Runs in the submit page after a refused submission: Codeforces' error messages. */
function readErrors() {
  return [...document.querySelectorAll(".error, .field-error")]
    .map((e) => e.textContent.trim())
    .filter(Boolean)
    .join(" ");
}

// ---------- Tabs ----------

/** Resolves once the tab has finished loading (after its next navigation, if asked). */
function pageLoaded(tabId, { afterNavigation = false } = {}) {
  return new Promise((resolve, reject) => {
    let sawLoading = !afterNavigation;
    const timer = setTimeout(() => done(new Error("Codeforces took too long to answer. Try again.")), 30000);
    const listener = (id, info) => {
      if (id !== tabId) return;
      if (info.status === "loading") sawLoading = true;
      if (info.status === "complete" && sawLoading) done();
    };
    const closed = (id) => id === tabId && done(new Error("The Codeforces tab was closed."));
    function done(err) {
      clearTimeout(timer);
      chrome.tabs.onUpdated.removeListener(listener);
      chrome.tabs.onRemoved.removeListener(closed);
      err ? reject(err) : resolve();
    }
    chrome.tabs.onUpdated.addListener(listener);
    chrome.tabs.onRemoved.addListener(closed);
    if (!afterNavigation) {
      chrome.tabs.get(tabId).then((t) => t.status === "complete" && done(), () => {});
    }
  });
}

/** Opens a page in a background tab, runs `work` on it, and closes the tab again. */
async function withTab(url, work) {
  const tab = await chrome.tabs.create({ url, active: false });
  try {
    await pageLoaded(tab.id);
    return await work(tab.id);
  } finally {
    chrome.tabs.remove(tab.id).catch(() => {});
  }
}
