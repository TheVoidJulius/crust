import { api } from "../api/codeforces";
import { ratingOf, useStore } from "../app/store";
import { ContestRow, ErrorNote, Skeleton } from "../components/parts";
import { useAsync } from "../hooks/useAsync";
import { upcoming } from "../lib/contests";

export function Contests() {
  const rating = useStore(ratingOf);
  const contests = useAsync(api.contests, []);
  const list = contests.data ? upcoming(contests.data) : [];

  return (
    <>
      <h2>Upcoming contests</h2>
      <p className="sub">Times are in your time zone. Each round says whether it changes your rating.</p>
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
    </>
  );
}
