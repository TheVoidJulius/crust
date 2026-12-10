<img src="icons/icon128.png" alt="" width="64" height="64">

# Crust for Codeforces (browser extension)

This extension lets [Crust](https://thevoidjulius.github.io/crust/) do two things it can't do on its
own, because browsers don't let one website read another:

- **Show problem statements inside Crust**, with the maths drawn and the examples filled in.
- **Submit your code** from Crust's editor, with the verdict shown live as Codeforces judges it.

It works in Chrome, Edge, Brave and other Chromium browsers (version 116 or newer).

## Install

The extension isn't in the Chrome Web Store yet, so you load it yourself:

1. Download this repository ([ZIP](https://github.com/TheVoidJulius/crust/archive/refs/heads/main.zip)) and unzip it.
2. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. Choose **Load unpacked** and pick this `extension` folder.
4. Log in on [codeforces.com](https://codeforces.com) in the same browser, then reload Crust.

To update, download the ZIP again, replace the folder, and press the reload button on the
extension's card.

## What it does, and doesn't

- It only runs on Crust's pages (`thevoidjulius.github.io/crust`, and `localhost` for development)
  and only talks to `codeforces.com`.
- **Statements:** it fetches the problem page with your Codeforces login and hands the HTML to
  Crust, which strips everything except plain formatting before showing it.
- **Submitting:** it opens Codeforces' own submit page in a tab beside Crust, fills in the problem,
  language and code, and presses Submit. Then it closes the tab and takes you back to Crust, which
  follows the verdict through the public Codeforces API.
- It never sees or stores your password, and it keeps no data of its own.
- If Codeforces asks you to prove you're a person, the form is already filled in and the check is
  in front of you: finish it and press Submit. The extension never tries to get past those checks
  itself.

Every request from the page is checked in [`lib/validate.js`](lib/validate.js): a page can only ask
for a ping, one problem's statement, or one submission of at most 64 KB of code.

## Files

| File | What it is |
| --- | --- |
| `manifest.json` | Permissions: run scripts on codeforces.com, and the bridge on Crust's pages |
| `bridge.js` | Runs on Crust's pages and passes messages between the page and the extension |
| `background.js` | Fetches statements and submits code |
| `lib/validate.js` | Checks every request before acting on it |
| `lib/languages.js` | Picks the newest matching compiler from Codeforces' own list |
| `icons/` | The Crust logo at 16, 32, 48 and 128 pixels |

The tests for `lib/` are in [`tests/extension.test.ts`](../tests/extension.test.ts).
