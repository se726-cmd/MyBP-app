import { useMemo, useState } from "react";
import { findPatterns, MIN_TIMES, PATTERN_CAUTION, patternDetail, patternTitle } from "../lib/patterns.js";

const FIRST = 2;

export default function Patterns({ entries }) {
  const { found, learning } = useMemo(() => findPatterns(entries), [entries]);
  const [all, setAll] = useState(false);
  return (
    <>
      {found.length > 0 ? (
        <>
          <ul className="patterns">
            {(all ? found : found.slice(0, FIRST)).map((p) => (
              <li key={`${p.kind}-${p.name}`}>
                <h3>{patternTitle(p)}</h3>
                <p>{patternDetail(p)}</p>
              </li>
            ))}
          </ul>
          {!all && found.length > FIRST && <button type="button" className="link" onClick={() => setAll(true)}>See all {found.length}</button>}
          <p><strong>{PATTERN_CAUTION}</strong> It may be worth asking your doctor about.</p>
        </>
      ) : (
        <p>
          Nothing stands out so far. The app compares your readings after a meal or activity with your
          usual readings, and your mornings after salty days with other mornings, once there are at least {MIN_TIMES} to compare.
        </p>
      )}
      <details className="how">
        <summary>How this works</summary>
        <p><strong>After a meal or activity:</strong> readings within 6 hours are compared with your other readings from the same half of the day.</p>
        <p><strong>After a missed dose:</strong> the same, for readings within 24 hours.</p>
        <p>
          <strong>After salty days:</strong> salt can also act more slowly. Morning readings are compared by the 3 days before
          them. A day is salty if you marked any meal High. A day with fewer than two meals logged isn’t counted as less salty.
        </p>
        <p>
          A pattern needs at least {MIN_TIMES} readings on each side and a clear difference. The 6 hours and 3 days are
          this app’s working choices, not medical cutoffs.
        </p>
        {learning.length > 0 && <p>Still learning: {learning.map((l) => `${l.name} (${l.count} of ${MIN_TIMES} readings)`).join(", ")}.</p>}
      </details>
    </>
  );
}
