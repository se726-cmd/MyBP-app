import { PERIODS } from "../lib/report.js";

// A set of choices. Real radio buttons or checkboxes underneath, so keyboards
// and screen readers work without extra code. With `many`, value is a list.
export function Choices({ legend, name, options, value, onChange, hideLegend, error, many }) {
  const pick = (id) => {
    if (!many) return onChange(id);
    onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
  };
  return (
    <fieldset className="choices" aria-describedby={error ? `${name}-error` : undefined}>
      <legend className={hideLegend ? "sr-only" : undefined}>{legend}</legend>
      <div>
        {options.map(([id, label]) => (
          <label key={id}>
            <input
              id={`${name}-${String(id).replaceAll(" ", "-")}`} type={many ? "checkbox" : "radio"} name={name}
              checked={many ? value.includes(id) : value === id} onChange={() => pick(id)}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
      {error && <p className="error" id={`${name}-error`}>{error}</p>}
    </fieldset>
  );
}

export function PeriodPicker({ days, setDays }) {
  return (
    <Choices hideLegend legend="Period" name="period" value={days} onChange={setDays}
      options={PERIODS.map((p) => [p.days, p.label])} />
  );
}

export function Field({ id, label, hint, error, children, ...input }) {
  const notes = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint && <p className="hint" id={`${id}-hint`}>{hint}</p>}
      {children || <input id={id} autoComplete="off" aria-invalid={Boolean(error)} aria-describedby={notes} {...input} />}
      {error && <p className="error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}

export function Notes({ id = "notes", label = "Notes (optional)", value, onChange }) {
  return (
    <Field id={id} label={label}>
      <textarea id={id} rows={2} maxLength={500} value={value} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

export function WhenField({ name = "when", legend = "When", form, set, error }) {
  return (
    <div className="when">
      <Choices legend={legend} name={name} value={form.when} onChange={(when) => set({ when })}
        options={[["now", "Just now"], ["earlier", "Earlier"]]} />
      {form.when === "earlier" && (
        <div className="row">
          <Field id={`${name}-date`} label="Date" type="date" value={form.date} onChange={(e) => set({ date: e.target.value })} aria-invalid={Boolean(error)} />
          <Field id={`${name}-time`} label="Time" type="time" value={form.time} onChange={(e) => set({ time: e.target.value })} aria-invalid={Boolean(error)} />
        </div>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  );
}

export function VeryHigh({ pregnant }) {
  return (
    <div className="emergency" role="alert">
      <h2>{pregnant ? "This is at or above 160/110" : "This is above 180/120"}</h2>
      <p>
        <strong>Call 911 or your local emergency number now</strong> if you also have{" "}
        {pregnant
          ? "a severe headache, a change in vision, belly pain, chest pain, a lot of swelling, shortness of breath, numbness, weakness or trouble speaking."
          : "chest pain, shortness of breath, back pain, numbness, weakness, a change in vision or trouble speaking."}{" "}
        Don’t wait to see if it comes down.
      </p>
      <p>
        {pregnant
          ? "No symptoms? Call your doctor or midwife right away."
          : "No symptoms? Wait at least one minute and measure again. If it is still this high, call your doctor."}
      </p>
    </div>
  );
}

export function UrgentSymptom({ notice }) {
  if (!notice) return null;
  return (
    <div className="emergency" role="alert">
      <p>
        {notice === "now"
          ? <><strong>This can be an emergency. Call 911 or your local emergency number now.</strong> Don’t stop to record it first.</>
          : <><strong>This symptom can be an emergency.</strong> If it is new, sudden or severe, or your blood pressure is very high, call 911 or your local emergency number now. Don’t stop to record it first.</>}
      </p>
    </div>
  );
}

export function focusFirstError() {
  requestAnimationFrame(() =>
    document.querySelector('form [aria-invalid="true"], form fieldset[aria-describedby] input')?.focus(),
  );
}

export const newId = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
