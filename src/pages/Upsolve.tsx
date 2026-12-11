import { Link } from "react-router";
import { api } from "../api/codeforces";
import { useStore, type Profile } from "../app/store";
import { ErrorNote, ProblemRows, Skeleton } from "../components/parts";
import { useAsync } from "../hooks/useAsync";
import { dateFmt, t, tn } from "../i18n";
import { nextUpsolve, REACH, upsolveRounds, type UpsolveRound } from "../lib/upsolve";
import { PracticeNav } from "./Paths";

const dayFmt = () => dateFmt({ day: "numeric", month: "short", year: "numeric" });

/** Loads the problem and contest lists once, and works out what's left to upsolve. */
function useUpsolve(profile: Profile | null) {
  const set = useAsync(api.problemset, []);
  const contests = useAsync(api.contests, []);
  const rounds: UpsolveRound[] | null =
    profile && set.data
      ? upsolveRounds({
          history: profile.history,
          subs: profile.subs,
          problems: set.data.problems,
          stats: set.data.problemStatistics,
          contests: contests.data,
          rating: profile.user.rating ?? null,
        })
      : null;
  return { rounds, error: set.error };
}

export function Upsolve() {
  const profile = useStore((s) => s.profile);
  const { rounds, error } = useUpsolve(profile);

  return (
    <>
      <PracticeNav />
      <h2>{t("up.title")}</h2>
      <p className="sub">{t("up.sub", { reach: String(REACH) })}</p>
      {!profile ? (
        <p className="empty">{t("up.noHandle")}</p>
      ) : error ? (
        <ErrorNote>{error.message}</ErrorNote>
      ) : !rounds ? (
        <Skeleton rows={6} />
      ) : !rounds.length ? (
        <p className="empty">{t("up.none")}</p>
      ) : (
        rounds.map((r) => (
          <section key={r.contestId} className="up-round" aria-labelledby={`up-${r.contestId}`}>
            <div className="block-head">
              <h3 id={`up-${r.contestId}`}>{r.name}</h3>
              <Link className="link" to={`/contest/${r.contestId}`}>
                {t("up.openRound")}
              </Link>
            </div>
            <p className="sub up-meta">
              {r.start ? dayFmt().format(new Date(r.start * 1000)) + " · " : ""}
              {tn("up.left", r.problems.length)}
            </p>
            <ProblemRows problems={r.problems} note={(p) => (p.tried ? t("up.tried") : null)} />
          </section>
        ))
      )}
    </>
  );
}

/** One line on "Your climb": how many problems wait, and which one to start with. */
export function UpsolveTeaser({ profile }: { profile: Profile }) {
  const { rounds } = useUpsolve(profile);
  if (!rounds?.length) return null;
  const count = rounds.reduce((n, r) => n + r.problems.length, 0);
  const next = nextUpsolve(rounds);
  return (
    <p className="cmp-cta up-cta">
      {tn("up.teaser", count)}{" "}
      {next && (
        <>
          <Link to={`/problem/${next.contestId}/${next.index}`}>{t("up.teaserNext", { key: next.key })}</Link>
          {" · "}
        </>
      )}
      <Link to="/upsolve">{t("up.seeAll")}</Link>
    </p>
  );
}
