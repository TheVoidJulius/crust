import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { api, type Submission } from "../api/codeforces";
import { useStore } from "../app/store";
import { cssVars, ErrorNote, Skeleton } from "../components/parts";
import { colorOf } from "../data/bands";
import { useAsync } from "../hooks/useAsync";
import { t } from "../i18n";
import { parseHandle } from "../lib/compareHandles";
import { addFriend, board, MAX_FRIENDS, readFriends, writeFriends } from "../lib/friends";
import { weekStart } from "../lib/habits";

export function Friends() {
  const profile = useStore((s) => s.profile);
  const [friends, setFriendsState] = useState(readFriends);
  const setFriends = (list: string[]) => {
    writeFriends(list);
    setFriendsState(list);
  };
  const [text, setText] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const h = parseHandle(text);
    if (!h) return setError(t("friends.bad"));
    setAdding(true);
    setError(null);
    try {
      const user = await api.userInfo(h);
      setFriends(addFriend(friends, user.handle));
      setText("");
    } catch {
      setError(t("err.noAccount", { handle: h }));
    } finally {
      setAdding(false);
    }
  };

  return (
    <>
      <h2>{t("friends.title")}</h2>
      <p className="sub">{t("friends.sub", { n: MAX_FRIENDS })}</p>
      <form className="race-form" onSubmit={add}>
        <label className="sr" htmlFor="friendHandle">
          {t("cmp.friendHandle")}
        </label>
        <input
          id="friendHandle"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("cmp.friendHandle")}
          autoCapitalize="off"
          spellCheck={false}
          required
          disabled={friends.length >= MAX_FRIENDS}
        />
        <button type="submit" className="btn quiet small" disabled={adding || friends.length >= MAX_FRIENDS}>
          {t("friends.add")}
        </button>
      </form>
      {error && <ErrorNote>{error}</ErrorNote>}
      {!profile ? (
        <p className="empty">{t("drill.noHandle")}</p>
      ) : friends.length === 0 ? (
        <p className="empty">{t("friends.none")}</p>
      ) : (
        <Board you={profile.user.handle} yourSubs={profile.subs} friends={friends} onRemove={(h) => setFriends(friends.filter((f) => f !== h))} />
      )}
    </>
  );
}

function Board({ you, yourSubs, friends, onRemove }: { you: string; yourSubs: Submission[]; friends: string[]; onRemove: (h: string) => void }) {
  const since = Math.floor(weekStart(new Date()).getTime() / 1000);
  const data = useAsync(async () => {
    const users = await api.usersInfo([you, ...friends]);
    const subs = new Map<string, Submission[]>([[you.toLowerCase(), yourSubs]]);
    for (const f of friends) subs.set(f.toLowerCase(), await api.recentSubmissions(f, 300));
    return board(users, subs, since, you);
  }, [friends.join(",")]);

  if (data.error) return <ErrorNote>{data.error.message}</ErrorNote>;
  if (!data.data) return <Skeleton rows={friends.length + 1} />;
  return (
    <>
      <h3 className="rev-head">{t("friends.week")}</h3>
      <ol className="friends-board">
        {data.data.map((r, i) => (
          <li key={r.handle} className={r.you ? "you" : ""}>
            <span className="mono fb-place">{i + 1}</span>
            <span className="fb-name" style={cssVars({ "--c": colorOf(r.rating) })}>
              {r.handle}
            </span>
            <span className="mono fb-rating">{r.rating ?? "—"}</span>
            <span className="fb-week">{t("friends.solved", { n: r.week })}</span>
            {r.you ? (
              <span />
            ) : (
              <span className="fb-actions">
                <Link className="link" to={`/compare/${you}/${r.handle}`}>
                  {t("cmp.go")}
                </Link>
                <button type="button" className="link" onClick={() => onRemove(r.handle)} aria-label={t("friends.removeLabel", { handle: r.handle })}>
                  {t("ws.remove")}
                </button>
              </span>
            )}
          </li>
        ))}
      </ol>
    </>
  );
}
