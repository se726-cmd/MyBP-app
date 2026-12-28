import { useState } from "react";
import DataTools from "../ui/DataTools.jsx";
import Ingredients from "../ui/Ingredients.jsx";
import { Choices, Field, focusFirstError, newId, TestLimits } from "../ui/bits.jsx";
import { dayKey } from "../lib/dates.js";
import { savedMeal } from "../lib/meals.js";
import { changeSchedule } from "../lib/medicines.js";
import { estimateText } from "../lib/nutrition.js";
import { scheduleText } from "../lib/report.js";
import { newestFirst, ofType } from "../lib/stats.js";
import { checkProfile, INCH, showWeight } from "../lib/validate.js";

function MedicineForm({ medicine, onSave, onCancel }) {
  const now = medicine?.schedule.at(-1);
  const [name, setName] = useState(medicine?.name ?? "");
  const [dose, setDose] = useState(now?.dose ?? "");
  const [times, setTimes] = useState(now ? now.times : ["08:00"]);
  const [errors, setErrors] = useState({});
  const submit = (event) => {
    event.preventDefault();
    const found = {
      ...(!name.trim() && { name: "Enter the medicine’s name." }),
      ...((times.some((t) => !t) || new Set(times).size < times.length) && { times: "Give each dose its own time, or remove it." }),
    };
    setErrors(found);
    if (Object.keys(found).length) return focusFirstError();
    const today = dayKey(new Date());
    const next = { dose: dose.trim(), times: [...times].sort() };
    if (!medicine) return onSave({ id: newId(), name: name.trim(), schedule: [{ from: today, ...next }] });
    const { sample, ...mine } = medicine;
    onSave({ ...changeSchedule(mine, next, today), name: name.trim() });
  };
  return (
    <form onSubmit={submit} noValidate className="card">
      <Field id="medicine-name" label="Medicine name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
      <Field id="medicine-dose" label="Dose (optional)" hint="As written on the label, such as 10 mg" maxLength={60} value={dose} onChange={(e) => setDose(e.target.value)} />
      <fieldset className="choices times">
        <legend>When did your doctor tell you to take it?</legend>
        {times.map((t, i) => (
          <div className="time-row" key={i}>
            <input type="time" aria-label={`Dose ${i + 1} time`} value={t} onChange={(e) => setTimes(times.map((x, j) => (j === i ? e.target.value : x)))} />
            <button type="button" className="link" onClick={() => setTimes(times.filter((_, j) => j !== i))}>Remove</button>
          </div>
        ))}
        {times.length === 0 && <p>Only when needed</p>}
        {times.length < 6 && <button type="button" className="quiet" onClick={() => setTimes([...times, times.length ? "20:00" : "08:00"])}>{times.length ? "Add another time" : "Add a set time"}</button>}
        {errors.times && <p className="error">{errors.times}</p>}
      </fieldset>
      <div className="actions">
        <button type="submit">Save medicine</button>
        <button type="button" className="quiet" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function MealForm({ meal, meals, onSave, onCancel, onChart }) {
  const [name, setName] = useState(meal?.name ?? "");
  const [ingredients, setIngredients] = useState(meal?.ingredients ?? []);
  const [error, setError] = useState("");
  const submit = (event) => {
    event.preventDefault();
    const same = savedMeal(meals, name);
    const problem = !name.trim() ? "Give this meal a name." : same && same.id !== meal?.id ? "You already have a meal with this name." : "";
    setError(problem);
    if (problem) return focusFirstError();
    onSave({ id: meal?.id ?? newId(), name: name.trim(), ingredients });
  };
  return (
    <form onSubmit={submit} noValidate className="card">
      <Field id="saved-meal-name" label="Meal name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} error={error} />
      <Ingredients value={ingredients} onChange={setIngredients} />
      <div className="actions">
        <button type="submit">Save meal</button>
        <button type="button" className="quiet" onClick={onCancel}>Cancel</button>
        {meal && <button type="button" className="link" onClick={() => onChart(meal)}>See on chart</button>}
      </div>
    </form>
  );
}

function AboutMe({ data, actions, setToast }) {
  const { profile } = data;
  const inches = profile.heightCm ? Math.round(profile.heightCm / INCH) : 0;
  const [form, setForm] = useState({
    units: profile.units, birthDate: profile.birthDate, sex: profile.sex, pregnant: profile.pregnant,
    cm: profile.heightCm ? String(Math.round(profile.heightCm)) : "",
    feet: inches ? String(Math.floor(inches / 12)) : "", inches: inches ? String(inches % 12) : "",
    goalSystolic: String(profile.goal?.systolic ?? ""), goalDiastolic: String(profile.goal?.diastolic ?? ""),
  });
  const [errors, setErrors] = useState({});
  const set = (change) => setForm((f) => ({ ...f, ...change }));
  const text = (name) => ({ value: form[name], onChange: (e) => set({ [name]: e.target.value }) });
  const weight = newestFirst(ofType(data.entries, "weight"))[0];

  const submit = async (event) => {
    event.preventDefault();
    const { errors: found, profile: next } = checkProfile(form);
    setErrors(found);
    if (!next) return focusFirstError();
    await actions.saveProfile(next);
    setToast({ text: "Your details were saved." });
  };

  return (
    <form onSubmit={submit} noValidate>
      <div>
        <h3>Goal from your doctor</h3>
        <p className="hint">Leave this blank if your doctor hasn’t given you one.</p>
        <div className="row pair">
          <Field id="goal-systolic" label="Top" inputMode="numeric" maxLength={3} aria-invalid={Boolean(errors.goal)} {...text("goalSystolic")} />
          <Field id="goal-diastolic" label="Bottom" inputMode="numeric" maxLength={3} aria-invalid={Boolean(errors.goal)} {...text("goalDiastolic")} />
        </div>
        {errors.goal && <p className="error">{errors.goal}</p>}
      </div>
      <Choices legend="Units" name="units" value={form.units} onChange={(units) => set({ units })} options={[["metric", "kg and cm"], ["imperial", "lb and ft"]]} />
      <Field id="birth-date" label="Date of birth" type="date" error={errors.birthDate} {...text("birthDate")} />
      <Choices legend="Sex" name="sex" value={form.sex} onChange={(sex) => set({ sex })} options={[["female", "Female"], ["male", "Male"], ["", "Prefer not to say"]]} />
      {form.sex !== "male" && (
        <label className="check">
          <input id="pregnant" type="checkbox" checked={form.pregnant} onChange={(e) => set({ pregnant: e.target.checked })} />
          <span>I’m pregnant. <small>The level for getting help quickly is lower in pregnancy.</small></span>
        </label>
      )}
      <div>
        {form.units === "metric"
          ? <Field id="height-cm" label="Height in centimeters" inputMode="decimal" maxLength={5} aria-invalid={Boolean(errors.height)} {...text("cm")} />
          : (
            <div className="row pair">
              <Field id="height-feet" label="Height, feet" inputMode="numeric" maxLength={1} aria-invalid={Boolean(errors.height)} {...text("feet")} />
              <Field id="height-inches" label="Inches" inputMode="decimal" maxLength={4} aria-invalid={Boolean(errors.height)} {...text("inches")} />
            </div>
          )}
        {errors.height && <p className="error">{errors.height}</p>}
      </div>
      <p>
        <strong>Weight:</strong> {weight ? showWeight(weight.kg, profile.units) : "not recorded"}. <a href="#add-weight">Add today’s weight</a>
      </p>
      <div className="actions"><button type="submit">Save my details</button></div>
    </form>
  );
}

export default function Setup({ data, actions, setToast, setFocus, focus, go }) {
  const [medicine, setMedicine] = useState(null); // null, "new", or the one being edited
  const [meal, setMeal] = useState(null);
  const active = data.medicines.filter((m) => !m.stoppedOn);

  const stopTracking = async (m) => {
    await actions.removeMedicine(m.id);
    setToast({ text: `${m.name} is no longer tracked.`, undo: () => actions.putMedicine(m) });
  };
  const seeOnChart = async (m) => {
    if (!data.chart.includes("meal")) await actions.saveChart([...data.chart, "meal"]);
    setFocus({ ...focus, meal: m.name });
    go("home");
    requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById("trend")?.scrollIntoView()));
  };
  const removeMeal = async (m) => {
    await actions.removeMeal(m.id);
    setToast({ text: `${m.name} was removed from My Meals.`, undo: () => actions.putMeal(m) });
  };

  return (
    <section className="page narrow setup">
      <h1>Setup</h1>
      <p className="lead">Do this once, and your daily check-in takes a few taps. Everything here is optional.</p>
      {data.entries.length === 0 && <p className="notice before"><span><TestLimits /></span></p>}

      <h2>My medicine</h2>
      <p>Use the times your doctor gave you.</p>
      <ul className="list">
        {active.map((m) => medicine?.id !== m.id && (
          <li key={m.id}>
            <div><p className="title">{[m.name, m.schedule.at(-1).dose].filter(Boolean).join(" ")}</p><p>{scheduleText(m.schedule.at(-1).times)}</p></div>
            <div className="entry-actions">
              <button type="button" className="link" aria-label={`Edit ${m.name}`} onClick={() => setMedicine(m)}>Edit</button>
              <button type="button" className="link" aria-label={`Stop tracking ${m.name}`} onClick={() => stopTracking(m)}>Stop tracking</button>
            </div>
          </li>
        ))}
      </ul>
      {medicine
        ? <MedicineForm key={medicine.id ?? "new"} medicine={medicine === "new" ? null : medicine} onCancel={() => setMedicine(null)}
            onSave={async (m) => { await actions.putMedicine(m); setMedicine(null); setToast({ text: `${m.name} saved.` }); }} />
        : <button type="button" className="quiet" onClick={() => setMedicine("new")}>Add a medicine</button>}
      {active.length > 0 && <p className="caption">“Stop tracking” only removes it from your check-in. Don’t stop taking a medicine without asking your doctor.</p>}

      <h2>My Meals</h2>
      <p>Save what you eat often. You’ll choose the salt level and portion each time you have it.</p>
      <ul className="list">
        {[...data.meals].sort((a, b) => a.name.localeCompare(b.name)).map((m) => meal?.id !== m.id && (
          <li key={m.id}>
            <div>
              <p className="title">{m.name}</p>
              <p>{m.ingredients.length ? m.ingredients.map((i) => i.name).join(", ") : "No ingredients yet"}</p>
              {estimateText(m.ingredients) && <p className="hint">{estimateText(m.ingredients)}</p>}
            </div>
            <div className="entry-actions">
              <button type="button" className="link" aria-label={`Edit ${m.name}`} onClick={() => setMeal(m)}>Edit</button>
              <button type="button" className="link" aria-label={`Remove ${m.name}`} onClick={() => removeMeal(m)}>Remove</button>
            </div>
          </li>
        ))}
      </ul>
      {meal
        ? <MealForm key={meal.id ?? "new"} meal={meal === "new" ? null : meal} meals={data.meals} onCancel={() => setMeal(null)} onChart={seeOnChart}
            onSave={async (m) => { await actions.putMeal(m); setMeal(null); setToast({ text: `${m.name} saved.` }); }} />
        : <button type="button" className="quiet" onClick={() => setMeal("new")}>Add a meal</button>}
      <p className="caption">
        Sodium and potassium are rough estimates from US Department of Agriculture food data. If you have kidney
        disease or take medicine that affects potassium, ask your doctor before changing what you eat.
      </p>

      <h2>About me</h2>
      <p>Used for your doctor’s summary. MyBP doesn’t use it to calculate a risk score.</p>
      <AboutMe key={JSON.stringify(data.profile)} data={data} actions={actions} setToast={setToast} />

      <DataTools data={data} actions={actions} setToast={setToast} />
    </section>
  );
}
