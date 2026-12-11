import { useState, type FormEvent } from "react";
import { api, type Contest, type Problem } from "../api/codeforces";
import { useAsync } from "../hooks/useAsync";
import { t, tn } from "../i18n";
import { parseHandle } from "../lib/compareHandles";
import { clockText, type ClockState, type ProblemResult } from "../lib/contestMode";
import { leader, readRace, rivalFrom, solvedBy, tally, writeRace, type Solve } from "../lib/race";
import { cssVars, ErrorNote } from "./parts";

/** Race a friend through a past round: their solves appear at the moment they happened, beside yours. */
export function Race({
  contest,
  clock,
  problems,
  results,
  you,
}: {
  contest: Contest;
  clock: ClockState;
  problems: Problem[];
  results: Map<string, ProblemResult>;
  you: string;
}) {
  const [friend, setFriendState] = useState(() => readRace(contest.id));
  const setFriend = (h: string | null) => {
    writeRace(contest.id, h);
    setFriendState(h);
  };
  const subs = useAsync(() => (friend ? api.contestSubmissions(contest.id, friend) : Promise.resolve(null)), [contest.id, friend]);
  const rival = subs.data && friend ? rivalFrom(friend, subs.data, contest.durationSeconds) : null;

  if (!friend) return <RaceForm onPick={setFriend} self={you} />;

  const head = (
    <div className="block-head">
      <h3>{t("race.vs", { friend })}</h3>
      <button type="button" className="link" onClick={() => setFriend(null)}>
        {t("race.change")}
      </button>
    </div>
  );
  if (subs.error) {
    return (
      <section className="race">
        {head}
        <ErrorNote>{subs.error.message}</ErrorNote>
      </section>
    );
  }
  if (!subs.data) {
    return (
      <section className="race">
        {head}
        <p className="race-note">{t("common.loading")}…</p>
      </section>
    );
  }
  if (!rival) {
    return (
      <section className="race">
        {head}
        <p className="race-note">{t("race.absent", { friend })}</p>
      </section>
    );
  }

  const mine = new Map<string, Solve>();
  for (const [index, r] of results) if (r.solved && r.solvedAfter != null) mine.set(index, { at: r.solvedAfter, wrong: r.wrong });

  // Before your run, their round stays hidden; during it, only what has happened so far shows.
  const elapsed = clock.kind === "run" ? clock.elapsed : clock.kind === "runOver" ? contest.durationSeconds : 0;
  const theirs = solvedBy(rival.solves, elapsed);
  const ready = clock.kind === "finished";
  const a = tally(mine);
  const b = tally(theirs);
  const lead = leader(a, b);
  const standing =
    lead === 1 ? t("race.youLead", { a: a.solved, b: b.solved }) : lead === -1 ? t("race.theyLead", { friend, a: a.solved, b: b.solved }) : t("race.level", { a: a.solved, b: b.solved });

  return (
    <section className="race" aria-live="polite">
      {head}
      {ready ? (
        <p className="race-note">
          {t(rival.kind === "live" ? "race.readyLive" : "race.readyVirtual", { friend })} {tn("race.theySolved", rival.solves.size)}
        </p>
      ) : (
        <>
          <p className={`race-standing ${lead === 1 ? "up" : lead === -1 ? "down" : ""}`}>
            {clock.kind === "runOver" ? t("race.final") + " " : ""}
            {standing}
          </p>
          <div className="race-grid" role="table" aria-label={t("race.vs", { friend })} style={cssVars({ "--n": problems.length })}>
            <div role="row">
              <span role="columnheader" />
              {problems.map((p) => (
                <span key={p.index} role="columnheader">
                  {p.index}
                </span>
              ))}
            </div>
            {[
              [t("cmp.you"), mine],
              [friend, theirs],
            ].map(([name, solves]) => (
              <div role="row" key={name as string}>
                <span role="rowheader">{name as string}</span>
                {problems.map((p) => {
                  const s = (solves as Map<string, Solve>).get(p.index);
                  return (
                    <span key={p.index} role="cell" className={s ? "done" : ""}>
                      {s ? clockText(s.at, false) : ""}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function RaceForm({ onPick, self }: { onPick: (handle: string) => void; self: string }) {
  const [text, setText] = useState("");
  const [bad, setBad] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const h = parseHandle(text);
    if (!h || h.toLowerCase() === self.toLowerCase()) return setBad(true);
    onPick(h);
  };
  return (
    <section className="race">
      <h3>{t("race.title")}</h3>
      <p className="race-note">{t("race.sub")}</p>
      <form className="race-form" onSubmit={submit}>
        <label className="sr" htmlFor="raceHandle">
          {t("cmp.friendHandle")}
        </label>
        <input
          id="raceHandle"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setBad(false);
          }}
          placeholder={t("cmp.friendHandle")}
          autoCapitalize="off"
          spellCheck={false}
          required
        />
        <button type="submit" className="btn quiet small">
          {t("race.go")}
        </button>
      </form>
      {bad && <p className="race-note bad">{t("race.bad")}</p>}
    </section>
  );
}
