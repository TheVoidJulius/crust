import { useEffect } from "react";
import { markGuideRead } from "../app/store";
import { VERDICTS } from "../data/verdicts";

const DIVISIONS = [
  ["Div. 4", "under 1400", "Your very first rounds"],
  ["Div. 3", "under 1600", "Newbies and Pupils"],
  ["Educational", "under 2100", "Learning classic techniques"],
  ["Div. 2", "under 2100", "Once A and B feel comfortable"],
  ["Div. 1 + 2", "everyone", "Big combined rounds"],
  ["Div. 1", "1900 and up", "Candidate Masters and above"],
];

export function Learn() {
  // Opening the guide ticks it off the first-steps checklist.
  useEffect(markGuideRead, []);

  return (
    <>
      <h2>Your first contest</h2>
      <p className="sub">A rated round is a timed set of problems, usually two hours long. Here's how one goes.</p>
      <ol className="timeline">
        <li>
          <h3>Register before it starts</h3>
          <p>
            Open the round from the Contests tab and register. Registration usually closes five minutes before the
            start. Pick Div. 4 or Div. 3 rounds first: they're written for newer people.
          </p>
        </li>
        <li>
          <h3>Read problem A first</h3>
          <p>
            Problems go from A, the easiest, upward. Solving A and B in your first round is a great result. Read the
            input format and the examples before you write any code.
          </p>
        </li>
        <li>
          <h3>Submit and read the verdict</h3>
          <p>
            Your code runs on hidden tests. If it fails you get a verdict like{" "}
            <span className="v bad">Wrong answer on test 2</span>. Fix it and resubmit; a wrong try usually costs only a
            small penalty.
          </p>
        </li>
        <li>
          <h3>Wait for system tests</h3>
          <p>
            After the round, every accepted solution runs again on more tests. Final results and rating changes appear
            an hour or two later.
          </p>
        </li>
        <li>
          <h3>Read the editorial and upsolve</h3>
          <p>
            The editorial explains each problem's solution. Solving the ones you missed after the round is how most
            people improve.
          </p>
        </li>
      </ol>

      <h2 className="spaced">What the judge is telling you</h2>
      <p className="sub">Every submission gets a verdict. Here's what each one means and what to try.</p>
      <dl className="verdicts">
        {VERDICTS.map((v) => (
          <div key={v.code}>
            <dt>
              <span className={`v ${v.tone}`}>{v.sample}</span>
            </dt>
            <dd>{v.help}</dd>
          </div>
        ))}
      </dl>

      <h2 className="spaced">Which rounds count for you</h2>
      <p className="sub">
        Your rating changes only in rounds rated for your level. You can join any other round just for practice.
      </p>
      <div className="table-wrap">
        <table className="divs">
          <thead>
            <tr>
              <th scope="col">Round</th>
              <th scope="col">Changes rating for</th>
              <th scope="col">Good for</th>
            </tr>
          </thead>
          <tbody>
            {DIVISIONS.map(([round, rated, good]) => (
              <tr key={round}>
                <td>{round}</td>
                <td className="mono">{rated}</td>
                <td>{good}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="sub after">
        Your first six rated rounds lift your rating quickly toward your real level, so an early drop is normal and
        doesn't last.
      </p>
    </>
  );
}
