const REPO = "https://github.com/TheVoidJulius/crust";
import { t } from "../i18n";

/** How to install the Crust extension, for Chrome, Edge, Brave and other Chromium browsers. */
export function ExtensionSetup() {
  return (
    <details className="ext-setup">
      <summary>{t("ext.get")}</summary>
      <p>
        {t("ext.what1")} <b>{t("ws.submit")}</b> {t("ext.what2")}
      </p>
      <ol>
        <li>
          {t("ext.s1a")}{" "}
          <a href={`${REPO}/archive/refs/heads/main.zip`} rel="noopener">
            {t("ext.s1link")}
          </a>{" "}
          {t("ext.s1b")}
        </li>
        <li>
          {t("ext.s2a")} <code>chrome://extensions</code> ({t("ext.or")} <code>edge://extensions</code>) {t("ext.s2b")} <b>{t("ext.devMode")}</b>.
        </li>
        <li>
          {t("ext.s3a")} <b>{t("ext.loadUnpacked")}</b> {t("ext.s3b")} <code>extension</code> {t("ext.s3c")}
        </li>
        <li>{t("ext.s4")}</li>
      </ol>
      <p className="ext-fine">
        {t("ext.fine")}{" "}
        <a href={`${REPO}/tree/main/extension`} target="_blank" rel="noopener">
          {t("ext.readCode")}
        </a>
        {t("welcome.end")}
      </p>
    </details>
  );
}
