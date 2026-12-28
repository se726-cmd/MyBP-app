import { useEffect, useMemo, useRef, useState } from "react";
import { REFERENCE, SALT } from "../lib/bp.js";
import { dayKey, DAY, formatDay, formatFullDay, formatTime, startOfDay } from "../lib/dates.js";
import { bp } from "../lib/report.js";
import { mealDays, mostLogged, symptomDays, symptomsShown } from "../lib/rows.js";
import { nameKey } from "../lib/meals.js";
import { byDay, inPeriod, mean, newestFirst, ofType } from "../lib/stats.js";
import { LB, showWeight } from "../lib/validate.js";
import RowMenu from "./RowMenu.jsx";

const M = { top: 18, right: 78, left: 40 };
const ROW = 34;
const MENU_ROW = 62;
const ROWS = {
  medicine: { label: "Medicine", other: "not taken", isOther: (e) => !e.taken },
  meal: { menu: "Show on the meals line", overview: "Salt level", all: "See all meals" },
  symptom: { menu: "Show on the symptoms line", overview: "Any symptom", all: "See all symptoms" },
  activity: { label: "Activity" },
};

function Mark({ x, y, r, other }) {
  if (!other) return <circle className="mark" cx={x} cy={y} r={r} />;
  const cross = `M${x - 5} ${y - 5}l10 10m0-10l-10 10`;
  return <><circle className="gap" cx={x} cy={y} r="7" /><path className="mark other" d={cross} /></>;
}

const SALT_SIZE = { low: 0.6, regular: 1, high: 1.9, "": 1 };
const SaltDot = ({ x, y, r, salt }) => (
  <circle className={salt ? "mark ringed" : "mark unsure"} cx={x} cy={y} r={r * SALT_SIZE[salt]} />
);

const CountDot = ({ x, y, r, count }) => count === 1
  ? <circle className="mark ringed" cx={x} cy={y} r={r} />
  : <><circle className="mark ringed" cx={x} cy={y} r="9" /><text className="count" x={x} y={y + 4} textAnchor="middle">{count}</text></>;

const NO_FOCUS = { meal: null, symptom: null };

export default function Chart({ data, days, extras, focus = NO_FOCUS, setFocus }) {
  const box = useRef(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState(null);
  const [menu, setMenu] = useState(null);
  const units = data.profile.units;
  const goal = data.profile.goal;

  const { bpDays, weights, marks } = useMemo(() => {
    const current = inPeriod(data.entries, days);
    const perDay = new Map();
    for (const w of ofType(current, "weight")) perDay.set(dayKey(w.at), [...(perDay.get(dayKey(w.at)) ?? []), w.kg]);
    return {
      bpDays: byDay(ofType(current, "reading")),
      weights: [...perDay].sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, list]) => ({ key, at: startOfDay(`${key}T12:00`), kg: mean(list) })),
      marks: Object.fromEntries(Object.keys(ROWS).map((type) => [type, ofType(current, type)])),
    };
  }, [data.entries, days]);

  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    watcher.observe(box.current);
    return () => watcher.disconnect();
  }, []);

  if (!bpDays.length) {
    return <div ref={box} className="empty"><p>No readings in this period. Choose a longer one, or add a reading.</p></div>;
  }

  const rows = Object.keys(ROWS).filter((r) => extras.includes(r));
  const showWeights = extras.includes("weight");
  const right = width - M.right;
  const top = M.top;
  const bottom = top + (width < 560 ? 220 : 260);
  const weightTop = bottom + 54;
  const weightBottom = weightTop + 74;
  const rowsTop = (showWeights ? weightBottom : bottom + 26) + 16;
  const rowY = {};
  let height = rowsTop;
  for (const type of rows) {
    height += ROWS[type].menu ? MENU_ROW : ROW;
    rowY[type] = height - 12;
  }

  // The dates cover the chosen period, so gaps in the record stay visible.
  const today = startOfDay(new Date()).getTime();
  const start = days ? startOfDay(new Date(), days - 1).getTime() : bpDays[0].at.getTime();
  const span = Math.max(today - start, DAY);
  const x = (at) => M.left + 8 + ((at - start) / span) * (right - M.left - 16);

  // On a narrow screen or a long period, smaller dots keep the days apart.
  const dot = Math.max(1.5, Math.min(4.5, (((right - M.left - 16) * DAY) / span) * 0.36));

  const xOfDay = (day) => x(startOfDay(`${day}T12:00`));

  const meals = mealDays(marks.meal, focus.meal).sort((a, b) => SALT_SIZE[a.salt] - SALT_SIZE[b.salt]);
  const symptoms = symptomDays(marks.symptom, focus.symptom).sort((a, b) => a.count - b.count);
  const inRow = {
    medicine: marks.medicine,
    activity: marks.activity,
    meal: marks.meal.filter((m) => !focus.meal || nameKey(m.name) === nameKey(focus.meal)),
    symptom: marks.symptom.filter((e) => symptomsShown(e, focus.symptom).length),
  };
  const describe = (type, e) => {
    const time = formatTime(e.at);
    if (type === "medicine") return `${e.name}, ${e.taken ? time : "not taken"}`;
    if (type === "meal") return `${e.name}, ${time}${e.salt ? `, ${e.salt} salt` : ", salt not sure"}`;
    if (type === "symptom") return `${symptomsShown(e, focus.symptom).join(", ")}, ${time}`;
    return `${e.name}, ${time}`;
  };
  const names = {
    meal: () => mostLogged(ofType(data.entries, "meal").map((m) => m.name), data.meals.map((m) => m.name)),
    symptom: () => mostLogged(ofType(data.entries, "symptom").flatMap((e) => e.symptoms)),
  };

  const eventDot = Math.max(dot, 4); // one meal or symptom is sparser, so its dots can stay larger
  const saltDot = Math.max(dot, 2.5);

  const lines = [["Home reference", REFERENCE], ...(goal && bp(goal) !== bp(REFERENCE) ? [["Doctor’s goal", goal]] : [])];
  const values = [...bpDays.flatMap((d) => [d.systolic, d.diastolic]), ...lines.flatMap(([, l]) => [l.systolic, l.diastolic])];
  const low = Math.floor((Math.min(...values) - 5) / 20) * 20;
  const high = Math.ceil((Math.max(...values) + 5) / 20) * 20;
  const y = (v) => top + ((high - v) / (high - low)) * (bottom - top);
  const ticks = [];
  for (let v = low; v <= high; v += 20) ticks.push(v);

  const kgs = weights.map((w) => w.kg);
  const pad = Math.max((Math.max(...kgs) - Math.min(...kgs)) * 0.2, 1);
  const wLow = Math.min(...kgs) - pad;
  const wHigh = Math.max(...kgs) + pad;
  const wy = (kg) => weightTop + ((wHigh - kg) / (wHigh - wLow)) * (weightBottom - weightTop);

  const wanted = Math.max(1, Math.min(Math.floor((right - M.left) / 90), Math.round(span / DAY)));
  const dates = Array.from({ length: wanted + 1 }, (_, i) => startOfDay(start + (span * i) / wanted + DAY / 2));
  const last = bpDays.at(-1);

  // Every day with something visible can be pointed at.
  const seen = new Map([...bpDays, ...(showWeights ? weights : [])].map((d) => [d.key, d.at]));
  for (const type of rows) for (const e of inRow[type]) seen.set(dayKey(e.at), startOfDay(e.at));
  const stops = [...seen].sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, at]) => ({ key, at }));
  const stop = active === null ? null : stops[Math.min(active, stops.length - 1)];
  const reading = stop && bpDays.find((d) => d.key === stop.key);
  const weight = stop && showWeights && weights.find((w) => w.key === stop.key);

  const onMove = (event) => {
    const at = event.clientX - box.current.getBoundingClientRect().left;
    let best = 0;
    stops.forEach((d, i) => {
      if (Math.abs(x(d.at) - at) < Math.abs(x(stops[best].at) - at)) best = i;
    });
    setActive(best);
  };
  const onKey = (event) => {
    if (event.target !== event.currentTarget) return;
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    setActive((i) => Math.max(0, Math.min(stops.length - 1, (i ?? stops.length) + step)));
  };

  return (
    <>
      <div
        ref={box} className="chart" tabIndex={0} role="group"
        aria-label="Blood pressure chart. Use the left and right arrow keys to read each day."
        onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
        onKeyDown={onKey} onBlur={() => setActive(null)}
      >
        {width > 0 && (
          <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
            {ticks.map((v) => (
              <g key={v}>
                <line className="grid" x1={M.left} x2={right} y1={y(v)} y2={y(v)} />
                <text x={M.left - 8} y={y(v) + 4} textAnchor="end">{v}</text>
              </g>
            ))}
            {lines.map(([name, line], i) => ["systolic", "diastolic"].map((field) => (
              <line key={name + field} className={`limit ${i ? "goal" : ""}`} x1={M.left} x2={right} y1={y(line[field])} y2={y(line[field])} />
            )))}
            {stop && <line className="crosshair" x1={x(stop.at)} x2={x(stop.at)} y1={top} y2={height - 4} />}
            {["systolic", "diastolic"].map((field) => (
              <g key={field} className={field}>
                <polyline points={bpDays.map((d) => `${x(d.at)},${y(d[field])}`).join(" ")} />
                {bpDays.map((d) => <circle key={d.key} cx={x(d.at)} cy={y(d[field])} r={stop?.key === d.key ? 6 : 4} />)}
                <text className="name" x={right + 8} y={y(last[field]) - 2}>{field === "systolic" ? "Top" : "Bottom"}</text>
                <text className="value" x={right + 8} y={y(last[field]) + 15}>{last[field]}</text>
              </g>
            ))}
            {dates.map((d, i) => (
              <text key={dayKey(d)} x={x(d)} y={bottom + 20} textAnchor={i === 0 ? "start" : "middle"}>{formatDay(d)}</text>
            ))}
            {showWeights && (
              <g className="weight">
                <text className="name" x={M.left} y={weightTop - 8}>Weight{!weights.length && ": none recorded"}</text>
                {weights.length > 0 && (
                  <>
                    {[Math.min(...kgs), Math.max(...kgs)].filter((v, i, a) => a.indexOf(v) === i).map((kg) => (
                      <g key={kg}>
                        <line className="grid" x1={M.left} x2={right} y1={wy(kg)} y2={wy(kg)} />
                        <text x={M.left - 8} y={wy(kg) + 4} textAnchor="end">{Math.round(units === "imperial" ? kg / LB : kg)}</text>
                      </g>
                    ))}
                    <polyline points={weights.map((w) => `${x(w.at)},${wy(w.kg)}`).join(" ")} />
                    {weights.map((w) => <circle key={w.key} cx={x(w.at)} cy={wy(w.kg)} r={stop?.key === w.key ? 6 : 4} />)}
                    <text className="value" x={right + 8} y={wy(weights.at(-1).kg) + 5}>{showWeight(weights.at(-1).kg, units)}</text>
                  </>
                )}
              </g>
            )}
            {rows.map((type) => {
              const row = ROWS[type];
              const cy = rowY[type];
              if (row.menu) {
                return (
                  <g key={type}>
                    <line className="grid" x1={M.left} x2={right} y1={cy} y2={cy} />
                    {type === "meal"
                      ? meals.map((d) => <SaltDot key={d.day} x={xOfDay(d.day)} y={cy} r={focus.meal ? eventDot : saltDot} salt={focus.meal ? "regular" : d.salt} />)
                      : symptoms.map((d) => <CountDot key={d.day} x={xOfDay(d.day)} y={cy} r={eventDot} count={d.count} />)}
                  </g>
                );
              }
              const perDay = new Map();
              for (const e of marks[type]) perDay.set(dayKey(e.at), perDay.get(dayKey(e.at)) || Boolean(row.isOther?.(e)));
              const key = row.other && [...perDay.values()].some(Boolean);
              return (
                <g key={type}>
                  <text className="name" x={M.left} y={cy - 11}>{row.label}{!perDay.size && ": none recorded"}{key && `, ✕ ${row.other}`}</text>
                  <line className="grid" x1={M.left} x2={right} y1={cy} y2={cy} />
                  {[...perDay].sort(([, a], [, b]) => a - b).map(([day, other]) => <Mark key={day} x={xOfDay(day)} y={cy} r={dot} other={other} />)}
                </g>
              );
            })}
          </svg>
        )}
        {width > 0 && rows.filter((type) => ROWS[type].menu).map((type) => {
          const label = focus[type] ?? ROWS[type].overview;
          const none = !(type === "meal" ? meals : symptoms).length;
          return (
            <div key={type} className="row-label" style={{ top: rowY[type] - 52, left: M.left }} onPointerDown={(e) => e.stopPropagation()} onPointerMove={(e) => e.stopPropagation()}>
              <button type="button" aria-haspopup="dialog" aria-label={`${ROWS[type].menu}: ${label}`} onClick={() => { setActive(null); setMenu(type); }}>
                <span>{label}</span><svg viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5l5 5 5-5" /></svg>
              </button>
              {none && <small>none in this period</small>}
            </div>
          );
        })}
        {stop && (
          <div className="tip" role="status" style={{ left: Math.max(0, Math.min(width - 230, x(stop.at) + (x(stop.at) > width / 2 ? -242 : 12))) }}>
            <p>{formatFullDay(stop.at)}</p>
            {reading && <p><strong>{bp(reading)}</strong> {reading.count === 1 ? "1 reading" : `average of ${reading.count}`}</p>}
            {weight && <p>{showWeight(weight.kg, units)}</p>}
            {rows.map((type) => {
              const list = newestFirst(inRow[type].filter((e) => dayKey(e.at) === stop.key)).reverse();
              return list.map((e) => <p key={e.id}>{describe(type, e)}</p>);
            })}
          </div>
        )}
      </div>
      {menu && (
        <RowMenu
          title={ROWS[menu].menu} overview={ROWS[menu].overview} allLabel={ROWS[menu].all} names={names[menu]()} value={focus[menu]}
          onPick={(name) => { setFocus({ ...focus, [menu]: name }); setMenu(null); }} onClose={() => setMenu(null)}
        />
      )}
      {rows.includes("meal") && !focus.meal && meals.length > 0 && (
        <p className="caption salt-key">
          Saltiest meal that day: {SALT.map(([salt, label]) => (
            <span key={label}><svg className="chart-key" viewBox="0 0 18 18" aria-hidden="true"><SaltDot x={9} y={9} r={4.5} salt={salt} /></svg>{label}</span>
          ))}
        </p>
      )}
      <p className="caption">
        Each dot is one day’s average. <i className="dash" /> {bp(REFERENCE)} home reference level
        {lines.length > 1 && <> <i className="dash goal" /> Your doctor’s goal, {bp(goal)}</>}
      </p>
    </>
  );
}
