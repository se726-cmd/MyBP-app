import { useState } from "react";
import { Choices, PeriodPicker } from "../ui/bits.jsx";
import { dayKey, formatFullDay, formatTime } from "../lib/dates.js";
import { describe, nearText } from "../lib/report.js";
import { inPeriod, nearestReading, newestFirst, readingsOf } from "../lib/stats.js";

const PAGE = 100;
const KINDS = [["all", "Everything"], ["reading", "Readings"], ["medicine", "Medicine"], ["meal", "Meals"], ["symptom", "Symptoms"], ["activity", "Activity"], ["weight", "Weight"], ["note", "Notes"]];

export default function History({ data, days, setDays, edit, remove }) {
  const [kind, setKind] = useState("all");
  const [limit, setLimit] = useState(PAGE);
  const matching = newestFirst(inPeriod(data.entries, days).filter((e) => kind === "all" || e.type === kind));
  const readings = readingsOf(data.entries);
  const groups = new Map();
  for (const e of matching.slice(0, limit)) groups.set(dayKey(e.at), [...(groups.get(dayKey(e.at)) ?? []), e]);

  return (
    <section className="page">
      <h1>History</h1>
      <div className="filters">
        <PeriodPicker days={days} setDays={setDays} />
        <Choices hideLegend legend="Show" name="kind" value={kind} onChange={setKind} options={KINDS} />
      </div>
      {matching.length === 0 && (
        <div className="empty">
          <p>Nothing recorded for this choice.</p>
          <a className="button" href="#check-in">Daily check-in</a>
        </div>
      )}
      {[...groups].map(([key, list]) => (
        <div className="day" key={key}>
          <h2>{formatFullDay(list[0].at)}</h2>
          <ul>
            {list.map((e) => {
              const { title, facts } = describe(e, { meals: data.meals, units: data.profile.units });
              if (e.type === "symptom") facts.push(`nearest reading ${nearText(nearestReading(e, readings))}`);
              return (
                <li key={e.id} className={e.type}>
                  <span className="time">{formatTime(e.at)}</span>
                  <div>
                    <p className="title">{title}</p>
                    {facts.length > 0 && <p>{facts.join(" · ")}</p>}
                    {e.notes && <p className="note">{e.notes}</p>}
                  </div>
                  <div className="entry-actions">
                    <button type="button" className="link" onClick={() => edit(e)} aria-label={`Edit ${title}`}>Edit</button>
                    <button type="button" className="link" onClick={() => remove(e)} aria-label={`Delete ${title}`}>Delete</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {matching.length > limit && (
        <button type="button" className="quiet" onClick={() => setLimit(limit + PAGE)}>Show older entries</button>
      )}
    </section>
  );
}
