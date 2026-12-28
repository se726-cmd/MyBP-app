import { dayKey } from "./dates.js";
import { isEntry, isMeal, isMedicine, isProfile } from "./validate.js";

// The only file that knows where data lives. Today that is this browser.
// To add accounts later, write another store with the same async functions
// that talks to a server.

export const KEY = "mybp.v2";
const OLD_KEY = "mybp.v1";
export const EMPTY_PROFILE = { units: "metric", birthDate: "", sex: "", heightCm: null, pregnant: false, goal: null };
export const EMPTY = { version: 2, entries: [], medicines: [], meals: [], profile: EMPTY_PROFILE, questions: "", chart: [] };

// The first draft stored meals and medicine differently.
function fromVersion1(data) {
  const entries = data.entries.filter((e) => e && !e.sample).map((e) => {
    if (e.type === "medicine") return { ...e, taken: true, due: null, medicineId: null };
    if (e.type === "meal") return { ...e, salt: { low: "low", some: "regular", high: "high" }[e.salt] ?? "", portion: "usual", ingredients: [] };
    return e;
  });
  return { ...EMPTY, entries, questions: data.questions };
}

// Turns anything that was saved into data the app can trust.
export function clean(data) {
  if (!Array.isArray(data?.entries)) throw new Error("Not MyBP data");
  const d = data.version === 1 ? fromVersion1(data) : data;
  const list = (value, check) => (Array.isArray(value) ? value.filter(check) : []);
  const result = {
    version: 2,
    entries: list(d.entries, isEntry),
    medicines: list(d.medicines, isMedicine),
    meals: list(d.meals, isMeal),
    profile: isProfile(d.profile) ? d.profile : EMPTY_PROFILE,
    questions: typeof d.questions === "string" ? d.questions : "",
    chart: list(d.chart, (c) => typeof c === "string"),
  };
  const size = (x) => ["entries", "medicines", "meals"].reduce((n, k) => n + (Array.isArray(x[k]) ? x[k].length : 0), 0);
  return { data: result, skipped: size(d) - size(result) };
}

const merge = (old, added) => [...new Map([...old, ...added].map((x) => [x.id, x])).values()];

export function createLocalStore(storage, { sample = () => EMPTY } = {}) {
  let memory = null; // Used only if the browser blocks storage.
  let problem = "";

  function read() {
    if (memory) return memory;
    let raw;
    let old;
    try {
      raw = storage.getItem(KEY);
      old = raw === null ? storage.getItem(OLD_KEY) : null;
    } catch {
      problem = "This browser is blocking storage, so entries will be lost when you close the page.";
      memory = sample();
      return memory;
    }
    if (raw === null && old === null) return write(sample());
    try {
      const parsed = JSON.parse(raw ?? old);
      const { data, skipped } = clean(parsed);
      if (raw === null) return write(data.entries.length ? data : sample());
      if (skipped) {
        storage.setItem(`${KEY}.damaged`, raw);
        problem = `${skipped} saved ${skipped === 1 ? "item" : "items"} could not be read and was left out.`;
        write(data);
      }
      return data;
    } catch {
      // Keep the unreadable copy instead of overwriting it.
      try {
        storage.setItem(`${KEY}.damaged`, raw ?? old);
      } catch { /* nothing more we can do */ }
      problem = "Your saved entries could not be read. A copy was kept in this browser.";
      return write(EMPTY);
    }
  }

  function write(data) {
    if (memory) return (memory = data);
    try {
      storage.setItem(KEY, JSON.stringify(data));
    } catch {
      problem = "This browser could not save. Entries will be lost when you close the page.";
      memory = data;
    }
    return data;
  }

  const result = (data) => ({ ...data, problem });
  // Every change starts from what is saved now, so two open tabs don't undo each other.
  const update = async (fn) => {
    const data = read();
    return result(write({ ...data, ...fn(data) }));
  };
  const without = (id) => (list) => list.filter((x) => x.id !== id);

  return {
    load: async () => result(read()),
    put: (added) => update((d) => ({ entries: merge(d.entries, [added].flat()) })),
    remove: (id) => update((d) => ({ entries: without(id)(d.entries) })),
    putMeal: (meal) => update((d) => ({ meals: merge(d.meals, [meal]) })),
    removeMeal: (id) => update((d) => ({ meals: without(id)(d.meals) })),
    putMedicine: (medicine) => update((d) => ({ medicines: merge(d.medicines, [medicine]) })),
    // A medicine with history is marked as stopped, so past doses still make sense.
    removeMedicine: (id, now = new Date()) =>
      update((d) => ({
        medicines: d.entries.some((e) => e.medicineId === id)
          ? d.medicines.map((m) => (m.id === id ? { ...m, stoppedOn: dayKey(now) } : m))
          : without(id)(d.medicines),
      })),
    saveProfile: (profile) => update(() => ({ profile })),
    saveQuestions: (questions) => update(() => ({ questions })),
    saveChart: (chart) => update(() => ({ chart })),
    removeSamples: () =>
      update((d) => {
        const mine = (list) => list.filter((x) => !x.sample);
        return {
          entries: mine(d.entries), medicines: mine(d.medicines), meals: mine(d.meals),
          profile: d.profile.sample ? { ...EMPTY_PROFILE, units: d.profile.units } : d.profile,
        };
      }),
    addSamples: () =>
      update((d) => {
        const s = sample();
        return { entries: merge(d.entries, s.entries), medicines: merge(d.medicines, s.medicines), meals: merge(d.meals, s.meals) };
      }),
    clear: () => update(() => EMPTY),
    // Puts back everything, for Undo.
    replace: (data) => update(() => ({ ...EMPTY, ...clean(data).data })),
    // Adds a backup to what is already here. Details already filled in are kept.
    restore: (backup) =>
      update((d) => ({
        entries: merge(d.entries, backup.entries),
        medicines: merge(d.medicines, backup.medicines),
        meals: merge(d.meals, backup.meals),
        profile: d.profile.birthDate || d.profile.goal || d.profile.heightCm ? d.profile : backup.profile,
        questions: d.questions || backup.questions,
      })),
  };
}
