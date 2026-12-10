import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { api, cached, links, type RatingChange, type Submission, type User } from "../api/codeforces";
import { useStore } from "../app/store";
import { cssVars, ErrorNote, Skeleton } from "../components/parts";
import { RatingChart } from "../components/RatingChart";
import { bandOf, colorOf } from "../data/bands";
import { STARTER_TAGS } from "../data/tags";
import { useAsync } from "../hooks/useAsync";
import {
  headToHead,
  parseHandle,
  solvedSplit,
  theySolvedYouHavent,
  topicCounts,
} from "../lib/compareHandles";
import { fmt, plural } from "../lib/format";
import { solvedKeys } from "../lib/stats";

interface Account {
  user: User;
  history: RatingChange[];
  subs: Submission[];
  solved: Set<string>;
}

/** One account's profile, history and submissions; the signed-in one is reused. */
function loadAccount(handle: string, mine: Account | null): Promise<Account> {
  if (mine && mine.user.handle.toLowerCase() === handle.toLowerCase()) return Promise.resolve(mine);
  return cached(`account:${handle.toLowerCase()}`, async () => {
    const user = await api.userInfo(handle);
    const [history, subs] = await Promise.all([api.userRating(user.handle), api.userStatus(user.handle)]);
    return { user, history, subs, solved: solvedKeys(subs) };
  });
}

const dateFmt = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });

export function Compare() {
  const { a = "", b = "" } = useParams();
  const profile = useStore((s) => s.profile);
  const accounts = useAsync(
    () => (a && b ? Promise.all([loadAccount(a, profile), loadAccount(b, profile)]) : Promise.resolve(null)),
    [a.toLowerCase(), b.toLowerCase()],
  );

  useEffect(() => {
    if (!a || !b) return;
    document.title = `${a} vs ${b} · Crust`;
    return () => {
      document.title = "Crust";
    };
  }, [a, b]);

  return (
    <div className="cmp">
      <h2>Compare two handles</h2>
      <p className="sub">
        Ratings side by side, the rounds you both entered, and problems the other one solved near your level.
      </p>
      <CompareForm a={a || profile?.user.handle || ""} b={b} />
      {!a || !b ? null : accounts.error ? (
        <ErrorNote>
          {/not found/i.test(accounts.error.message)
            ? "One of those handles doesn't exist on Codeforces. Check the spelling."
            : accounts.error.message}
        </ErrorNote>
      ) : !accounts.data ? (
        <>
          <p className="status-line">Loading both accounts. Busy accounts take a few seconds…</p>
          <Skeleton rows={6} />
        </>
      ) : (
        <Comparison a={accounts.data[0]} b={accounts.data[1]} />
      )}
    </div>
  );
}

function CompareForm({ a, b }: { a: string; b: string }) {
  const navigate = useNavigate();
  const [first, setFirst] = useState(a);
  const [second, setSecond] = useState(b);
  const [bad, setBad] = useState(false);
  useEffect(() => setFirst(a), [a]);
  useEffect(() => setSecond(b), [b]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const x = parseHandle(first);
    const y = parseHandle(second);
    setBad(!x || !y);
    if (x && y) navigate(`/compare/${encodeURIComponent(x)}/${encodeURIComponent(y)}`);
  };
  return (
    <form className="cmp-form" onSubmit={submit}>
      <label>
        <span>You</span>
        <input value={first} onChange={(e) => setFirst(e.target.value)} placeholder="Your handle" aria-invalid={bad && !parseHandle(first)} />
      </label>
      <span className="cmp-vs" aria-hidden="true">
        vs
      </span>
      <label>
        <span>Them</span>
        <input value={second} onChange={(e) => setSecond(e.target.value)} placeholder="A friend's handle" aria-invalid={bad && !parseHandle(second)} />
      </label>
      <button className="btn" type="submit">
        Compare
      </button>
      {bad && <p className="error">Type two Codeforces handles, or paste their profile links.</p>}
    </form>
  );
}

function Comparison({ a, b }: { a: Account; b: Account }) {
  const h2h = useMemo(() => headToHead(a.history, b.history), [a, b]);
  const split = useMemo(() => solvedSplit(a.solved, b.solved), [a, b]);
  const topics = useMemo(() => topicCounts(a.subs, b.subs, STARTER_TAGS), [a, b]);
  const ideas = useMemo(() => theySolvedYouHavent(b.subs, a.solved, a.user.rating ?? null), [a, b]);
  const maxTopic = Math.max(1, ...topics.flatMap((t) => [t.a, t.b]));
  const [showAll, setShowAll] = useState(false);
  const same = a.user.handle.toLowerCase() === b.user.handle.toLowerCase();

  const rows: Array<[string, (x: Account) => string | number]> = [
    ["Rating", (x) => x.user.rating ?? "Unrated"],
    ["Best rating", (x) => x.user.maxRating ?? "—"],
    ["Rated rounds", (x) => fmt(x.history.length)],
    ["Problems solved", (x) => fmt(x.solved.size)],
  ];

  return (
    <>
      <div className="cmp-table" role="table" aria-label="Side by side">
        <div role="row" className="cmp-row cmp-names">
          <span role="columnheader" />
          {[a, b].map((x, i) => (
            <span role="columnheader" key={i} className={`cmp-who ${i ? "them" : "you"}`}>
              <a href={`https://codeforces.com/profile/${x.user.handle}`} target="_blank" rel="noopener" style={{ color: colorOf(x.user.rating) }}>
                {x.user.handle}
              </a>
              <small>{x.user.rating != null ? bandOf(x.user.rating).name : "Unrated"}</small>
            </span>
          ))}
        </div>
        {rows.map(([label, get]) => (
          <div role="row" className="cmp-row" key={label}>
            <span role="rowheader">{label}</span>
            <span role="cell">{get(a)}</span>
            <span role="cell">{get(b)}</span>
          </div>
        ))}
      </div>

      {(a.history.length > 0 || b.history.length > 0) && (
        <div className="chart-wrap">
          <div className="block-head">
            <h3>Rating over time</h3>
            <span className="cmp-legend">
              <i className="you" /> {a.user.handle} <i className="them" /> {b.user.handle}
            </span>
          </div>
          <RatingChart history={a.history} compare={b.history} />
        </div>
      )}

      {!same && (
        <section className="cmp-section">
          <h3>Head to head</h3>
          {h2h.rounds.length ? (
            <>
              <p className="sub">
                {plural(h2h.rounds.length, "rated round")} together.{" "}
                <strong>
                  Placed higher: {a.user.handle} {h2h.a}, {b.user.handle} {h2h.b}
                  {h2h.ties ? `, tied ${h2h.ties}` : ""}.
                </strong>
              </p>
              <div className="h2h">
                {(showAll ? h2h.rounds : h2h.rounds.slice(0, 8)).map((r) => (
                  <a key={r.contestId} className="h2h-row" href={links.contest(r.contestId)} target="_blank" rel="noopener">
                    <span>
                      <span className="pname">{r.contestName}</span>
                      <span className="ptags">{dateFmt.format(new Date(r.time * 1000))}</span>
                    </span>
                    <span className={r.rankA < r.rankB ? "win" : ""}>#{fmt(r.rankA)}</span>
                    <span className={r.rankB < r.rankA ? "win" : ""}>#{fmt(r.rankB)}</span>
                  </a>
                ))}
              </div>
              {h2h.rounds.length > 8 && (
                <button type="button" className="link" onClick={() => setShowAll((v) => !v)}>
                  {showAll ? "Show fewer" : `Show all ${h2h.rounds.length}`}
                </button>
              )}
            </>
          ) : (
            <p className="sub">No rated rounds together yet. Pick one on the Contests tab and enter it together.</p>
          )}
        </section>
      )}

      <section className="cmp-section">
        <h3>Problems</h3>
        <p className="sub">
          {fmt(split.both)} solved by both · {fmt(split.onlyA)} only by {a.user.handle} · {fmt(split.onlyB)} only by{" "}
          {b.user.handle}
        </p>
        <div className="cmp-topics">
          {topics.map((t) => (
            <div key={t.topic} className="cmp-topic">
              <span className="cmp-topic-name">{t.topic}</span>
              <span className="cmp-bars">
                <i className="you" style={cssVars({ "--w": t.a / maxTopic })} title={`${a.user.handle}: ${t.a}`} />
                <i className="them" style={cssVars({ "--w": t.b / maxTopic })} title={`${b.user.handle}: ${t.b}`} />
              </span>
              <span className="mono">
                {t.a} · {t.b}
              </span>
            </div>
          ))}
        </div>
      </section>

      {!same && (
        <section className="cmp-section">
          <h3>
            {b.user.handle} solved these, {a.user.handle} hasn't
          </h3>
          <p className="sub">Near {a.user.handle}'s level, easiest first. A good list to work through next.</p>
          {ideas.length ? (
            <div className="plist">
              {ideas.map((p) => (
                <Link key={`${p.contestId}${p.index}`} className="prow" to={`/problem/${p.contestId}/${p.index}`}>
                  <span className="pcode">
                    {p.contestId}
                    {p.index}
                  </span>
                  <span>
                    <span className="pname">{p.name}</span>
                    <span className="ptags">{p.tags.filter((t) => !t.startsWith("*")).slice(0, 3).join(", ")}</span>
                  </span>
                  <span />
                  <span className="prate" style={cssVars({ "--c": colorOf(p.rating) })}>
                    {p.rating}
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="empty">Nothing near your level that you haven't solved. Try comparing with someone a bit stronger.</p>
          )}
        </section>
      )}
    </>
  );
}
