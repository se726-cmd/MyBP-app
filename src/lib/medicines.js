import { dayKey, startOfDay } from "./dates.js";

// A medicine keeps a list of dated schedules, so changing the dose or time
// today does not rewrite what was due last month:
// { id, name, schedule: [{ from: "2026-03-01", dose: "10 mg", times: ["08:00"] }], stoppedOn }

export function scheduleOn(medicine, day) {
  if (medicine.stoppedOn && day >= medicine.stoppedOn) return null;
  return medicine.schedule.filter((s) => s.from <= day).at(-1) ?? null;
}

export function changeSchedule(medicine, { dose, times }, today) {
  const sorted = [...times].sort();
  const now = medicine.schedule.at(-1);
  if (now.dose === dose && now.times.join() === sorted.join()) return medicine;
  return {
    ...medicine,
    schedule: [...medicine.schedule.filter((s) => s.from < today), { from: today, dose, times: sorted }],
  };
}

export const doseId = (medicineId, day, due) => `dose:${medicineId}:${day}:${due}`;

export function dosesOn(medicines, day) {
  return medicines
    .flatMap((m) =>
      (scheduleOn(m, day)?.times ?? []).map((due) => ({
        id: doseId(m.id, day, due), medicineId: m.id, name: m.name, dose: scheduleOn(m, day).dose, day, due,
      })),
    )
    .sort((a, b) => (a.due < b.due ? -1 : 1));
}

// Counts recorded and unrecorded doses. "Not recorded" is kept apart from
// "missed", because forgetting to open the app is not a missed dose.
export function doseSummary(medicines, entries, days, now = new Date()) {
  const byId = new Map(entries.filter((e) => e.type === "medicine").map((e) => [e.id, e]));
  const today = dayKey(now);
  const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  return medicines
    .map((m) => {
      const first = m.schedule[0].from;
      const from = days ? dayKey(startOfDay(now, days - 1)) : first;
      const count = { taken: 0, missed: 0, unrecorded: 0 };
      for (let d = startOfDay(`${from > first ? from : first}T12:00`); dayKey(d) <= today; d = startOfDay(d, -1)) {
        for (const dose of dosesOn([m], dayKey(d))) {
          const saved = byId.get(dose.id);
          if (saved) count[saved.taken ? "taken" : "missed"] += 1;
          else if (dose.day < today || dose.due <= time) count.unrecorded += 1;
        }
      }
      const asNeeded = entries.filter(
        (e) => e.type === "medicine" && e.medicineId === m.id && !e.due && e.taken && (!days || dayKey(e.at) >= from),
      ).length;
      const last = scheduleOn(m, today) ?? m.schedule.at(-1);
      return { id: m.id, name: m.name, dose: last.dose, times: last.times, stopped: Boolean(m.stoppedOn), asNeeded, ...count };
    })
    .filter((m) => !m.stopped || m.taken || m.missed || m.asNeeded);
}
