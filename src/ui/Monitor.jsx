import { formatWhen } from "../lib/dates.js";

// Segments: top, top right, bottom right, bottom, bottom left, top left, middle.
const LIT = { 0: "1111110", 1: "0110000", 2: "1101101", 3: "1111001", 4: "0110011", 5: "1011011", 6: "1011111", 7: "1110000", 8: "1111111", 9: "1111011", " ": "0000000" };
const SHAPES = [
  "10,4 46,4 39,12 17,12", "48,6 48,46 44,49 40,44 40,14", "48,54 48,94 40,86 40,56 44,51",
  "10,96 17,88 39,88 46,96", "8,54 12,51 16,56 16,86 8,94", "8,6 16,14 16,44 12,49 8,46",
  "14,50 18,46 38,46 42,50 38,54 18,54",
];

function Digits({ value, small }) {
  const text = String(value ?? "").padStart(3, " ").slice(-3);
  return (
    <svg className={small ? "digits small" : "digits"} viewBox="0 0 168 100" aria-hidden="true">
      {[...text].map((char, i) => (
        <g key={i} transform={`translate(${i * 56} 0)`}>
          {SHAPES.map((points, s) => (
            <polygon key={s} points={points} className={LIT[char]?.[s] === "1" ? "on" : "off"} />
          ))}
        </g>
      ))}
    </svg>
  );
}

export default function Monitor({ reading, average }) {
  return (
    <figure className="monitor">
      <div className="lcd">
        <p className="lcd-when">{reading ? formatWhen(reading.at) : "No readings yet"}</p>
        {reading && (
          <p className="sr-only">
            {reading.systolic} over {reading.diastolic}
            {reading.pulse ? `, pulse ${reading.pulse}` : ""}
          </p>
        )}
        <div className="lcd-row" aria-hidden="true"><span>Top<small>systolic, mm Hg</small></span><Digits value={reading?.systolic} /></div>
        <div className="lcd-row" aria-hidden="true"><span>Bottom<small>diastolic, mm Hg</small></span><Digits value={reading?.diastolic} /></div>
        <div className="lcd-row" aria-hidden="true"><span>Pulse<small>beats a minute</small></span><Digits value={reading?.pulse} small /></div>
      </div>
      <figcaption>
        {average ? <>Your 30-day average is <strong>{average.systolic}/{average.diastolic}</strong></> : "Your latest reading will show here."}
      </figcaption>
    </figure>
  );
}
