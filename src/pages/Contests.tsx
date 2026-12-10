import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { api, type Contest } from "../api/codeforces";
import { ratingOf, useStore } from "../app/store";
import { ContestRow, ErrorNote, Skeleton } from "../components/parts";
import { useAsync } from "../hooks/useAsync";
import { useNow } from "../hooks/useNow";
import { parseContestId, recentFinished } from "../lib/contestMode";
import { contestFit, countdown, durationText, upcoming } from "../lib/contests";
import { contestsToIcs, downloadIcs } from "../lib/ics";
import { dateFmt, t } from "../i18n";

export function Contests() {
  const rating = useStore(ratingOf);
  const contests = useAsync(api.contests, []);
  const nowSec = Math.floor(useNow() / 1000);
  const list = contests.data ? upcoming(contests.data).filter((c) => c.startTimeSeconds! > nowSec) : [];
  const live = contests.data
    ? contests.data.filter(
        (c) =>
          c.phase !== "FINISHED" &&
          c.startTimeSeconds != null &&
          nowSec >= c.startTimeSeconds &&
          nowSec < c.startTimeSeconds + c.durationSeconds,
      )
    : [];
  // Past rounds that would have counted for you, or any round with no handle entered.
  const past = contests.data
    ? recentFinished(contests.data, 8, (c) => {
        const level = contestFit(c, rating).level;
        return level === "counts" || (rating === undefined && level !== "closed");
      })
    : [];

  return (
    <>
      {live.length > 0 && (
        <section className="cm-live">
          <h2>{t("contests.live")}</h2>
          <div className="clist">
            {live.map((c) => (
              <article key={c.id} className="cm-pick live">
                <div>
                  <h3>{c.name}</h3>
                  <LiveLeft contest={c} />
                </div>
                <Link className="btn" to={`/contest/${c.id}`}>
                  {t("contests.openMode")}
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}

      <div className="head-row">
        <h2>{t("contests.upcoming")}</h2>
        {list.some((c) => contestFit(c, rating).level !== "closed") && (
          <button
            type="button"
            className="btn quiet small"
            onClick={() => {
              const open = list.filter((c) => contestFit(c, rating).level !== "closed");
              downloadIcs(
                "codeforces-contests.ics",
                contestsToIcs(open, { note: (c) => contestFit(c, rating).text }),
              );
            }}
          >
            {t("contests.addAll")}
          </button>
        )}
      </div>
      <p className="sub">{t("contests.sub")}</p>
      {contests.error ? (
        <ErrorNote>{contests.error.message}</ErrorNote>
      ) : !contests.data ? (
        <Skeleton rows={4} />
      ) : list.length ? (
        <div className="clist">
          {list.map((c) => (
            <ContestRow key={c.id} contest={c} rating={rating} />
          ))}
        </div>
      ) : (
        <p className="empty">{t("contests.none")}</p>
      )}

      <h2 className="cm-past-title">{t("contests.past")}</h2>
      <p className="sub">{t("contests.pastSub")}</p>
      <OpenById />
      {contests.data && past.length > 0 && (
        <div className="clist">
          {past.map((c) => (
            <article key={c.id} className="cm-pick">
              <div>
                <h3>{c.name}</h3>
                <div className="when">
                  {dateFmt({ day: "numeric", month: "short", year: "numeric" }).format(new Date(c.startTimeSeconds! * 1000))} · {durationText(c.durationSeconds)}
                </div>
              </div>
              <Link className="btn quiet" to={`/contest/${c.id}`}>
                {t("common.open")}
              </Link>
            </article>
          ))}
        </div>
      )}
    </>
  );
}

function LiveLeft({ contest }: { contest: Contest }) {
  const now = useNow() / 1000;
  return <div className="when">{t("contests.left", { time: countdown(contest.startTimeSeconds! + contest.durationSeconds - now) })}</div>;
}

function OpenById() {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [bad, setBad] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const id = parseContestId(text);
    setBad(id == null);
    if (id != null) navigate(`/contest/${id}`);
  };
  return (
    <form className="cm-open" onSubmit={submit}>
      <label htmlFor="cm-id">{t("contests.idLabel")}</label>
      <div>
        <input
          id="cm-id"
          inputMode="numeric"
          placeholder={t("contests.idPlaceholder")}
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-invalid={bad}
        />
        <button className="btn" type="submit">
          {t("common.open")}
        </button>
      </div>
      {bad && <p className="error">{t("contests.badId")}</p>}
    </form>
  );
}
