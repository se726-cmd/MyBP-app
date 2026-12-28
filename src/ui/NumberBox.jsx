import { useEffect, useRef } from "react";

const HOLD = 450; // ms before holding a button starts to repeat

// The next value when a button is pressed. An empty box goes to `start` first,
// so nothing is filled in until the person asks for it.
export function step(value, by, { start, min, max }) {
  const text = String(value).trim();
  const now = /^\d+$/.test(text) ? Number(text) : null;
  return String(now === null ? start : Math.min(max, Math.max(min, now + by)));
}

// A number to type, or to change with the up and down buttons or arrow keys.
export default function NumberBox({ id, name, value, onChange, limits, invalid, describedBy }) {
  const latest = useRef(value);
  latest.current = value;
  const timer = useRef(null);
  const held = useRef(false);

  const change = (by) => {
    latest.current = step(latest.current, by, limits);
    onChange(latest.current);
  };
  const stop = () => clearTimeout(timer.current);
  useEffect(() => stop, []);

  // A tap counts on release, so scrolling the page past a button changes nothing.
  const press = (by) => (event) => {
    if (event.button) return;
    held.current = false;
    stop();
    let turns = 0;
    const repeat = () => {
      held.current = true;
      change(by);
      turns += 1;
      timer.current = setTimeout(repeat, turns < 8 ? 130 : 55);
    };
    timer.current = setTimeout(repeat, HOLD);
  };
  const button = (by, label, path) => (
    <button
      type="button" tabIndex={-1} aria-label={`${name} ${label}`}
      onPointerDown={press(by)} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => { if (!held.current) change(by); held.current = false; }}
    >
      <svg viewBox="0 0 24 14" aria-hidden="true"><path d={path} /></svg>
    </button>
  );
  return (
    <div className={invalid ? "number-box invalid" : "number-box"}>
      {button(1, "up", "M3 11.5l9-9 9 9")}
      <input
        id={id} className="big" autoComplete="off" inputMode="numeric" maxLength={3}
        aria-invalid={invalid} aria-describedby={describedBy} value={value} onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          const by = { ArrowUp: 1, ArrowDown: -1 }[e.key];
          if (by) { e.preventDefault(); change(by); }
        }}
      />
      {button(-1, "down", "M3 2.5l9 9 9-9")}
    </div>
  );
}
