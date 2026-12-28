import { useEffect, useState } from "react";
import { ActivityFields, EMPTY, MealFields, ReadingFields, SymptomFields } from "../ui/Fields.jsx";
import { Choices, Field, focusFirstError, newId, LowReading, Notes, SymptomNotices, VeryHigh, WhenField } from "../ui/bits.jsx";
import { isLow, isVeryHigh, notices, unanswered } from "../lib/bp.js";
import { dayKey, formatTime, fromFields, startOfDay, timeKey } from "../lib/dates.js";
import { savedMeal } from "../lib/meals.js";
import { dosesOn, scheduleOn } from "../lib/medicines.js";
import { bp, describe } from "../lib/report.js";
import { situationNow } from "../lib/stats.js";
import { checkActivity, checkMeal, checkReading, checkSymptom } from "../lib/validate.js";
import { clearDraft, useDraft } from "../useDraft.js";

const DRAFT = "mybp.check-in";
const START = {
  first: EMPTY.reading, second: EMPTY.reading, measured: EMPTY.time,
  doses: {}, asNeeded: [],
  meal: EMPTY.meal, ate: EMPTY.time,
  symptom: EMPTY.symptom, felt: EMPTY.time,
  activity: EMPTY.activity, did: EMPTY.time,
  note: "",
};
const filled = (r) => Boolean(r.systolic || r.diastolic || r.pulse);

function MinuteTimer() {
  const [left, setLeft] = useState(null);
  useEffect(() => {
    if (!left) return;
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);
  if (left === null) return <button type="button" className="quiet" onClick={() => setLeft(60)}>Start a one-minute timer</button>;
  return <p className="timer" role="status">{left ? `${left} seconds. Sit quietly.` : "Time for your second reading."}</p>;
}

function Doses({ list, saved, form, set, today, errors }) {
  const change = (dose, value) => set({ ...form, [dose.id]: value });
  return list.map((dose) => {
    const record = saved.get(dose.id);
    const now = form[dose.id] ?? (record ? { taken: record.taken, time: timeKey(record.at) } : null);
    return (
      <div className="dose" key={dose.id}>
        <div>
          <p className="title">{[dose.name, dose.dose].filter(Boolean).join(" ")}</p>
          <p className="hint">{dose.day === today ? "Due" : "Yesterday,"} {formatTime(`${dose.day}T${dose.due}`)}</p>
        </div>
        <Choices hideLegend legend={`${dose.name}, due ${dose.due}`} name={dose.id} value={now ? String(now.taken) : null}
          options={[["true", "Taken"], ["false", "Not taken"]]}
          onChange={(v) => change(dose, { taken: v === "true", time: dose.day === today ? timeKey(new Date()) : dose.due })} />
        {now?.taken && (
          <Field id={`${dose.id}-time`} label="Time taken" type="time" value={now.time} error={errors[dose.id]}
            onChange={(e) => change(dose, { taken: true, time: e.target.value })} />
        )}
      </div>
    );
  });
}

export default function CheckIn({ data, actions, setToast }) {
  const [form, setForm] = useDraft(DRAFT, START);
  const [errors, setErrors] = useState({});
  const [confirming, setConfirming] = useState(false);
  const [saved, setSaved] = useState(null);
  const pregnant = data.profile.pregnant;
  const set = (part) => (change) => {
    setForm((f) => ({ ...f, [part]: { ...f[part], ...change } }));
    setConfirming(false);
  };

  const today = dayKey(new Date());
  const yesterday = dayKey(startOfDay(new Date(), 1));
  const records = new Map(data.entries.filter((e) => e.type === "medicine").map((e) => [e.id, e]));
  const doses = [
    ...dosesOn(data.medicines, yesterday).filter((d) => !records.has(d.id)),
    ...dosesOn(data.medicines, today),
  ];
  const asNeeded = data.medicines.filter((m) => scheduleOn(m, today)?.times.length === 0);

  const readings = [form.first, form.second].filter(filled)
    .map((r) => ({ systolic: Number(r.systolic), diastolic: Number(r.diastolic) }));
  const typed = readings.filter((r) => r.diastolic >= 20 && r.systolic >= 60 && r.systolic > r.diastolic);
  const veryHigh = typed.some((r) => isVeryHigh(r, pregnant));
  const low = typed.some(isLow);
  const situation = situationNow(data, typed);
  const shown = notices(form.symptom, situation);

  const submit = async (event) => {
    event.preventDefault();
    const now = new Date();
    const found = {};
    const entries = [];
    let unusual = false;
    const keep = (part, checked) => {
      if (Object.keys(checked.errors).length) found[part] = checked.errors;
      else entries.push({ id: newId(), ...checked.entry });
      return checked.entry;
    };

    const both = filled(form.first) && filled(form.second);
    for (const part of ["first", "second"]) {
      if (!filled(form[part])) continue;
      const checked = checkReading({ ...form[part], ...form.measured, notes: "" }, now);
      unusual ||= checked.unusual;
      const entry = keep(part, checked);
      // The two readings were a minute apart, so store them that way.
      if (entry && both && part === "first") entries.at(-1).at = new Date(new Date(entry.at) - 60_000).toISOString();
    }

    const doseErrors = {};
    for (const dose of doses) {
      const choice = form.doses[dose.id];
      if (!choice) continue;
      const due = fromFields(dose.day, dose.due);
      const at = choice.taken ? fromFields(dose.day, choice.time) : new Date(Math.min(due, now));
      if (!at || at > now) doseErrors[dose.id] = at ? "This time is in the future." : "Choose a time.";
      else entries.push({ id: dose.id, type: "medicine", at: at.toISOString(), medicineId: dose.medicineId, name: dose.name, dose: dose.dose, due: dose.due, taken: choice.taken, notes: "" });
    }
    if (Object.keys(doseErrors).length) found.doses = doseErrors;
    for (const m of asNeeded.filter((x) => form.asNeeded.includes(x.id))) {
      entries.push({ id: newId(), type: "medicine", at: now.toISOString(), medicineId: m.id, name: m.name, dose: scheduleOn(m, today).dose, due: null, taken: true, notes: "" });
    }

    const { meal, symptom, activity } = form;
    let newMeal = null;
    if (meal.name.trim()) {
      const known = savedMeal(data.meals, meal.name);
      const entry = keep("meal", checkMeal({ ...meal, ...form.ate, ingredients: known?.ingredients ?? [] }, now));
      if (entry && meal.keep && !known) newMeal = { id: newId(), name: entry.name, ingredients: [] };
    }
    if (symptom.symptoms.length || symptom.other.trim() || symptom.severity) {
      const checked = checkSymptom({ ...symptom, ...form.felt, notes: "" }, now);
      keep("symptom", { ...checked, errors: { ...checked.errors, ...unanswered(symptom, situation) } });
    }
    if (activity.name.trim() || activity.minutes) keep("activity", checkActivity({ ...activity, ...form.did }, now));
    if (form.note.trim()) entries.push({ id: newId(), type: "note", at: now.toISOString(), notes: form.note.trim() });

    if (!Object.keys(found).length && !entries.length) found.nothing = "Fill in at least one part first.";
    setErrors(found);
    if (Object.keys(found).length) return focusFirstError();
    if (unusual && !confirming) return setConfirming(true);

    await actions.put(entries);
    if (newMeal) await actions.putMeal(newMeal);
    clearDraft(DRAFT);
    setForm(START);
    setConfirming(false);
    setSaved({ entries, newMeal, veryHigh, low, shown });
    window.scrollTo(0, 0);
  };

  if (saved) {
    const high = saved.entries.find((e) => e.type === "reading");
    return (
      <section className="page narrow">
        <h1>Check-in saved</h1>
        {saved.veryHigh && <VeryHigh pregnant={pregnant} />}
        {!saved.veryHigh && <SymptomNotices list={saved.shown} />}
        {saved.low && !saved.veryHigh && !saved.shown.length && <LowReading />}
        <ul className="plain">
          {saved.entries.map((e) => {
            const { title, facts } = describe(e, { meals: data.meals, units: data.profile.units });
            return <li key={e.id}><strong>{title}</strong>{facts.length > 0 && <><br />{facts.join(" · ")}</>}</li>;
          })}
        </ul>
        {high && <p className="caption">One reading can be high or low for many reasons. Your average tells you more.</p>}
        {saved.newMeal && <p>“{saved.newMeal.name}” is now in My Meals. <a href="#setup">Add its ingredients</a> to see sodium and potassium.</p>}
        <div className="actions">
          <a className="button" href="#home">Done</a>
          <button type="button" className="quiet" onClick={() => setSaved(null)}>Add something else</button>
        </div>
      </section>
    );
  }

  return (
    <section className="page narrow">
      <h1>Daily check-in</h1>
      <p className="lead">Fill in only what you have. You can come back later for the rest.</p>
      <form onSubmit={submit} noValidate className="sections">
        <section>
          <h2>Blood pressure</h2>
          <p className="hint">Sit quietly for five minutes first, with your arm supported at heart level.</p>
          <ReadingFields prefix="first-" form={form.first} set={set("first")} errors={errors.first ?? {}} />
          {(filled(form.first) || filled(form.second)) && (
            <>
              <h3>Second reading</h3>
              <p className="hint">Wait one minute, then measure again. Skip this if you can’t.</p>
              <MinuteTimer />
              <ReadingFields prefix="second-" form={form.second} set={set("second")} errors={errors.second ?? {}} />
              <WhenField name="measured" legend="When did you measure?" form={form.measured} set={set("measured")} error={errors.first?.when ?? errors.second?.when} />
            </>
          )}
          {veryHigh && <VeryHigh pregnant={pregnant} />}
          {low && !veryHigh && <LowReading />}
        </section>

        <section>
          <h2>Medicine</h2>
          {doses.length + asNeeded.length === 0 && <p>No medicine is set up. <a href="#setup">Add yours in Setup</a>, and it will show here each day.</p>}
          <Doses list={doses} saved={records} today={today} form={form.doses} errors={errors.doses ?? {}} set={(next) => setForm((f) => ({ ...f, doses: next }))} />
          {asNeeded.length > 0 && (
            <Choices many legend="Taken only when needed. Tap if you took it just now." name="as-needed" value={form.asNeeded}
              onChange={(list) => setForm((f) => ({ ...f, asNeeded: list }))} options={asNeeded.map((m) => [m.id, m.name])} />
          )}
        </section>

        <section>
          <h2>Meal</h2>
          <MealFields data={data} form={form.meal} set={set("meal")} errors={errors.meal ?? {}} />
          <WhenField name="ate" legend="When did you eat?" form={form.ate} set={set("ate")} error={errors.meal?.when} />
        </section>

        <details open={Boolean(errors.symptom) || undefined}>
          <summary>Symptoms <small>Optional</small></summary>
          <SymptomFields form={form.symptom} set={set("symptom")} errors={errors.symptom ?? {}} situation={situation} />
          <WhenField name="felt" legend="When did it start?" form={form.felt} set={set("felt")} error={errors.symptom?.when} />
        </details>
        <details open={Boolean(errors.activity) || undefined}>
          <summary>Activity <small>Optional</small></summary>
          <ActivityFields data={data} form={form.activity} set={set("activity")} errors={errors.activity ?? {}} />
          <WhenField name="did" legend="When?" form={form.did} set={set("did")} error={errors.activity?.when} />
        </details>
        <details>
          <summary>Note <small>Optional</small></summary>
          <Notes id="note" label="Anything else about today" value={form.note} onChange={(note) => setForm((f) => ({ ...f, note }))} />
        </details>

        {confirming && (
          <p className="notice" role="alert">
            <span><strong>{readings.map(bp).join(" and ")} {readings.length === 1 ? "is" : "are"} unusual.</strong> Check against your monitor. If it’s right, choose “Yes, save it”.</span>
          </p>
        )}
        {errors.nothing && <p className="error" role="alert">{errors.nothing}</p>}
        <div className="actions">
          <button type="submit">{confirming ? "Yes, save it" : "Save check-in"}</button>
          <button type="button" className="quiet" onClick={() => { setForm(START); setErrors({}); setConfirming(false); setToast({ text: "Form cleared." }); }}>Clear</button>
        </div>
      </form>
    </section>
  );
}
