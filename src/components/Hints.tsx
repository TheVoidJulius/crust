import { useState } from "react";
import { links } from "../api/codeforces";
import { tagHelp } from "../data/tags";
import { t } from "../i18n";
import { hintSteps, readHints, writeHints } from "../lib/hints";

/** Topics and the editorial, one step at a time, so you only spoil as much as you need. */
export function Hints({ problemKey, contestId, tags, solved }: { problemKey: string; contestId: number; tags: string[]; solved: boolean }) {
  const steps = hintSteps(tags);
  const [opened, setOpened] = useState(() => (solved ? steps.length : Math.min(readHints(problemKey), steps.length)));
  const open = () => {
    const next = opened + 1;
    writeHints(problemKey, next);
    setOpened(next);
  };
  const shown = steps.slice(0, opened);
  const last = shown[shown.length - 1];

  return (
    <div className="hints" aria-live="polite">
      {last && last.kind !== "editorial" && (
        <ul className="ws-tags" aria-label={t("ws.topics")}>
          {last.tags.map((tag) => (
            <li key={tag} title={tagHelp(tag)}>
              {tag}
            </li>
          ))}
        </ul>
      )}
      {last?.kind === "firstTopic" && tagHelp(last.tags[0]) && <p className="hint-help">{tagHelp(last.tags[0])}</p>}
      {last?.kind === "editorial" && (
        <>
          {last.tags.length > 0 && (
            <ul className="ws-tags" aria-label={t("ws.topics")}>
              {last.tags.map((tag) => (
                <li key={tag} title={tagHelp(tag)}>
                  {tag}
                </li>
              ))}
            </ul>
          )}
          <p className="hint-help">
            {t("hint.editorial")}{" "}
            <a href={links.contest(contestId)} target="_blank" rel="noopener">
              {t("cm.onCf")}
            </a>
          </p>
        </>
      )}
      {opened < steps.length && (
        <button type="button" className="btn quiet small" onClick={open}>
          {opened === 0
            ? t("hint.first")
            : steps[opened].kind === "editorial"
              ? t("hint.editorialBtn")
              : t("hint.next", { n: opened + 1, all: steps.length })}
        </button>
      )}
    </div>
  );
}
