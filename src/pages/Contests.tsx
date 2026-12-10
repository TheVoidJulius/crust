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

const dateFmt = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });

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
          <h2>Live now</h2>
          <div className="clist">
            {live.map((c) => (
              <article key={c.id} className="cm-pick live">
                <div>
                  <h3>{c.name}</h3>
                  <LiveLeft contest={c} />
                </div>
                <Link className="btn" to={`/contest/${c.id}`}>
                  Open contest mode
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}

      <div className="head-row">
        <h2>Upcoming contests</h2>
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
            Add all to calendar
          </button>
        )}
      </div>
      <p className="sub">
        Times are in your time zone. Each round says whether it changes your rating. Open one in contest mode to get its
        problems the moment it starts. Calendar files remind you a day and half an hour before; adding a round again
        updates it instead of making a copy.
      </p>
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
        <p className="empty">No contests are scheduled right now. New rounds usually appear a week or two ahead.</p>
      )}

      <h2 className="cm-past-title">Practise a past contest</h2>
      <p className="sub">
        Contest mode puts the problems, a timer and what you've solved on one screen. Do a past round as a timed run to
        get used to the clock.
      </p>
      <OpenById />
      {contests.data && past.length > 0 && (
        <div className="clist">
          {past.map((c) => (
            <article key={c.id} className="cm-pick">
              <div>
                <h3>{c.name}</h3>
                <div className="when">
                  {dateFmt.format(new Date(c.startTimeSeconds! * 1000))} · {durationText(c.durationSeconds)}
                </div>
              </div>
              <Link className="btn quiet" to={`/contest/${c.id}`}>
                Open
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
  return <div className="when">{countdown(contest.startTimeSeconds! + contest.durationSeconds - now)} left</div>;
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
      <label htmlFor="cm-id">Contest number or link</label>
      <div>
        <input
          id="cm-id"
          inputMode="numeric"
          placeholder="2000, or a codeforces.com/contest/… link"
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-invalid={bad}
        />
        <button className="btn" type="submit">
          Open
        </button>
      </div>
      {bad && <p className="error">That doesn't look like a contest number. It's the number in the contest's link.</p>}
    </form>
  );
}
