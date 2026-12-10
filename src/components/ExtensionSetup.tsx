const REPO = "https://github.com/TheVoidJulius/crust";

/** How to install the Crust extension, for Chrome, Edge, Brave and other Chromium browsers. */
export function ExtensionSetup() {
  return (
    <details className="ext-setup">
      <summary>Get the Crust extension</summary>
      <p>
        With it, statements show right here and <b>Submit</b> sends your code through your own Codeforces login. It
        works in Chrome, Edge, Brave and other Chromium browsers.
      </p>
      <ol>
        <li>
          Download Crust from{" "}
          <a href={`${REPO}/archive/refs/heads/main.zip`} rel="noopener">
            GitHub as a ZIP
          </a>{" "}
          and unzip it.
        </li>
        <li>
          Open <code>chrome://extensions</code> (or <code>edge://extensions</code>) and turn on <b>Developer mode</b>.
        </li>
        <li>
          Choose <b>Load unpacked</b> and pick the <code>extension</code> folder inside the unzipped files.
        </li>
        <li>Reload this page, and make sure you're logged in on codeforces.com.</li>
      </ol>
      <p className="ext-fine">
        The extension only talks to codeforces.com and to Crust's own pages. It never sees your password.{" "}
        <a href={`${REPO}/tree/main/extension`} target="_blank" rel="noopener">
          Read its code
        </a>
        .
      </p>
    </details>
  );
}
