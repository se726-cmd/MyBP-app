import { useEffect, useRef, useState } from "react";
import Chart from "../ui/Chart.jsx";
import { PeriodPicker } from "../ui/bits.jsx";
import { REFERENCE, SEVERITY } from "../lib/bp.js";
import { formatDate, formatTime } from "../lib/dates.js";
import { PATTERN_CAUTION, patternDetail, patternTitle } from "../lib/patterns.js";
import { bp, buildReport, count, lasted, medicineLine, nearText, periodName, REPORT_SOURCE, reportText } from "../lib/report.js";

const IN_PREVIEW = import.meta.env.MODE === "artifact";
const MOST_SYMPTOMS = 5;

export default function Report({ data, actions, days, setDays }) {
  const [text, setText] = useState(data.questions);
  const [everyReading, setEveryReading] = useState(false);
  const [copied, setCopied] = useState("");
  const latest = useRef(text);
  latest.current = text;
  const report = buildReport(data, days);
  const { average: avg } = report;

  // Save shortly after typing stops, and at once when leaving the page.
  useEffect(() => {
    if (text === data.questions) return;
    const timer = setTimeout(() => actions.saveQuestions(text), 400);
    return () => clearTimeout(timer);
  }, [text, data.questions, actions]);
  useEffect(() => () => { actions.saveQuestions(latest.current); }, [actions]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(reportText(report, text, everyReading));
      setCopied("Copied. You can paste it into an email or message.");
    } catch {
      setCopied("Your browser blocked copying. Select the summary below and copy it instead.");
    }
  };

  return (
    <section className="page report">
      <div className="page-head no-print">
        <h1>For my doctor</h1>
        <PeriodPicker days={days} setDays={setDays} />
      </div>
      <div className="no-print">
        <label htmlFor="questions">Questions I want to ask</label>
        <textarea id="questions" rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
        <label className="check">
          <input id="every-reading" type="checkbox" checked={everyReading} onChange={(e) => setEveryReading(e.target.checked)} />
          <span>Include every reading, which adds pages</span>
        </label>
        <div className="actions">
          <button type="button" onClick={copy}>Copy summary</button>
          {!IN_PREVIEW && <button type="button" className="quiet" onClick={() => window.print()}>Print or save as PDF</button>}
        </div>
        <p role="status" className="caption">{copied || (IN_PREVIEW && "Printing works on the real site, not in this preview.")}</p>
      </div>

      <article className="sheet">
        <header>
          <h2>Home blood pressure summary</h2>
          <p>{periodName(days)}, prepared {formatDate(report.now)}</p>
          {report.about.length > 0 && <p>{report.about.join(" · ")}</p>}
          {report.hasSample && <p><strong>Includes made-up sample data. Not for medical use.</strong></p>}
          <p className="print-only">Name: ______________________________</p>
        </header>
        {!avg ? <p>No readings in this period.</p> : (
          <>
            <dl className="figures">
              {[
                ["Average", bp(avg), `${count(avg.count, "reading")}${avg.pulse ? `, pulse ${avg.pulse}` : ""}`],
                report.morning && ["Before noon", bp(report.morning), count(report.morning.count, "reading")],
                report.later && ["Noon and later", bp(report.later), count(report.later.count, "reading")],
                ["Highest", bp(report.highest), formatDate(report.highest.at)],
                ["Lowest", bp(report.lowest), formatDate(report.lowest.at)],
              ].filter(Boolean).map(([name, value, detail]) => (
                <div key={name}><dt>{name}</dt><dd>{value}</dd><dd>{detail}</dd></div>
              ))}
            </dl>
            <p>
              {report.above} of {count(report.readings.length, "reading")} {report.above === 1 ? "was" : "were"} at or above the {bp(REFERENCE)} home reference level.
              {report.goal && ` Goal from doctor: ${bp(report.goal)}.`}
            </p>
            <Chart data={data} days={days} extras={[]} />
          </>
        )}
        <div className="columns">
          <section>
            <h3>Medicine</h3>
            {report.medicines.length === 0 ? <p>None set up.</p> : (
              <ul className="plain">
                {report.medicines.map((m) => {
                  const { name, detail } = medicineLine(m);
                  return <li key={m.id}><strong>{name}</strong>, {detail}</li>;
                })}
              </ul>
            )}
            {report.daily.length > 0 && <><h3>Meals, activity and weight</h3>{report.daily.map((d) => <p key={d}>{d}</p>)}</>}
          </section>
          <section>
            <h3>Symptoms</h3>
            {report.symptoms.length === 0 ? <p>None recorded.</p> : (
              <ul className="plain">
                {report.symptoms.slice(0, MOST_SYMPTOMS).map((s) => (
                  <li key={s.id}>
                    <strong>{s.symptoms.join(", ")}</strong>, {formatDate(s.at)} at {formatTime(s.at)}
                    <br />
                    {[SEVERITY[s.severity], lasted(s) && `lasted ${lasted(s)}`, `nearest reading ${nearText(s.near)}`].filter(Boolean).join(", ")}
                    {s.notes && <><br />{s.notes}</>}
                  </li>
                ))}
              </ul>
            )}
            {report.symptoms.length > MOST_SYMPTOMS && <p>And {report.symptoms.length - MOST_SYMPTOMS} more in the app.</p>}
          </section>
        </div>
        {report.patterns.length > 0 && (
          <>
            <h3>Possible patterns</h3>
            <ul className="plain">
              {report.patterns.map((p) => <li key={`${p.kind}-${p.name}`}><strong>{patternTitle(p)}.</strong> {patternDetail(p)}</li>)}
            </ul>
            <p>{PATTERN_CAUTION}</p>
          </>
        )}
        {report.notes.length > 0 && (
          <><h3>Notes</h3><ul className="plain">{report.notes.slice(0, MOST_SYMPTOMS).map((n) => <li key={n.id}>{formatDate(n.at)}: {n.notes}</li>)}</ul></>
        )}
        {text.trim() && <><h3>Questions</h3><p className="pre">{text.trim()}</p></>}
        {everyReading && avg && (
          <>
            <h3>All readings</h3>
            <table>
              <thead><tr><th>Date</th><th>Time</th><th>mm Hg</th><th>Pulse</th></tr></thead>
              <tbody>
                {report.readings.map((r) => (
                  <tr key={r.id}><td>{formatDate(r.at)}</td><td>{formatTime(r.at)}</td><td>{bp(r)}</td><td>{r.pulse ?? "–"}</td></tr>
                ))}
              </tbody>
            </table>
          </>
        )}
        <p className="caption">{REPORT_SOURCE}</p>
      </article>
    </section>
  );
}
