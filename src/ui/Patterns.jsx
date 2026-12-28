import { findPatterns, MIN_TIMES, PATTERN_CAUTION, patternDetail, patternTitle } from "../lib/patterns.js";

export default function Patterns({ entries }) {
  const { found, learning } = findPatterns(entries);
  return (
    <>
      {found.length > 0 ? (
        <>
          <ul className="patterns">
            {found.map((p) => (
              <li key={`${p.kind}-${p.name}`}>
                <h3>{patternTitle(p)}</h3>
                <p>{patternDetail(p)}</p>
              </li>
            ))}
          </ul>
          <p><strong>{PATTERN_CAUTION}</strong> It may be worth asking your doctor about.</p>
        </>
      ) : (
        <p>
          Nothing stands out so far. The app compares your readings after a meal or activity with your
          usual readings, once there are at least {MIN_TIMES} to compare.
        </p>
      )}
      {learning.length > 0 && (
        <p className="caption">
          Still learning: {learning.map((l) => `${l.name} (${l.count} of ${MIN_TIMES})`).join(", ")}. A meal counts when you
          also take a reading within six hours after it.
        </p>
      )}
    </>
  );
}
