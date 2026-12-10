// Runs on Crust's pages and passes messages between the page and the extension.
// Only messages posted by the page's own window, from its own origin, are passed on.
const VERSION = chrome.runtime.getManifest().version;

function reply(message) {
  window.postMessage({ source: "crust-extension", ...message }, location.origin);
}

window.addEventListener("message", (event) => {
  if (event.source !== window || event.origin !== location.origin) return;
  const msg = event.data;
  if (!msg || msg.source !== "crust-page" || typeof msg.id !== "number") return;
  chrome.runtime
    .sendMessage({ type: msg.type, payload: msg.payload })
    .then(
      (res) => reply({ id: msg.id, ...(res ?? { ok: false, error: "The extension didn't answer." }) }),
      (err) => reply({ id: msg.id, ok: false, error: String(err?.message ?? err) }),
    );
});

// Say hello, so Crust knows the extension is installed.
reply({ type: "hello", version: VERSION });
