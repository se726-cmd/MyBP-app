import { useCallback, useEffect, useRef, useState } from "react";
import { actions, useEntries } from "./useEntries.js";
import { clearDraft } from "./useDraft.js";
import Home from "./views/Home.jsx";
import CheckIn from "./views/CheckIn.jsx";
import EntryForm, { FORM_TYPES } from "./views/EntryForm.jsx";
import History from "./views/History.jsx";
import Report from "./views/Report.jsx";
import Setup from "./views/Setup.jsx";

const NAV = [
  ["home", "Home", "M3 11 12 4l9 7v9h-6v-6H9v6H3z"],
  ["check-in", "Check in", "M12 5v14M5 12h14"],
  ["history", "History", "M4 6h16M4 12h16M4 18h16"],
  ["report", "Doctor", "M6 3h9l4 4v14H6zM9 12h7M9 16h7"],
  ["setup", "Setup", "M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6"],
];
const VIEWS = { home: Home, "check-in": CheckIn, history: History, report: Report, setup: Setup };

const viewFromHash = () => {
  const id = window.location.hash.slice(1);
  return id in VIEWS || FORM_TYPES.includes(id.replace(/^add-/, "")) ? id : "home";
};

export default function App() {
  const data = useEntries();
  const [view, setView] = useState(viewFromHash);
  const [editing, setEditing] = useState(null);
  const [days, setDays] = useState(30);
  const [focus, setFocus] = useState({ meal: null, symptom: null }); // what the chart's meals and symptoms lines show
  const [toast, setToast] = useState(null);
  const [visit, setVisit] = useState(0);
  const main = useRef(null);
  const firstView = useRef(true);

  useEffect(() => {
    const onHash = () => setView(viewFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    if (!view.startsWith("add-")) setEditing(null);
    if (firstView.current) {
      firstView.current = false;
      return;
    }
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [view]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 8000);
    return () => clearTimeout(timer);
  }, [toast]);

  const go = useCallback((id) => {
    window.location.hash = id;
    setView(id);
  }, []);

  if (!data) return <p className="loading">Loading your entries…</p>;

  const edit = (entry) => {
    clearDraft(`mybp.${entry.type}.edit`);
    setEditing(entry);
    go(`add-${entry.type}`);
  };
  const remove = async (entry) => {
    await actions.remove(entry.id);
    setToast({ text: "Entry deleted.", undo: () => actions.put(entry) });
  };

  const View = VIEWS[view] ?? EntryForm;
  return (
    <>
      <header className="top">
        <a className="brand" href="#home">
          <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M2 17h7l4-9 6 16 3-7h8" /></svg>
          MyBP
        </a>
        <nav aria-label="Main">
          {NAV.map(([id, label, path]) => (
            <a key={id} href={`#${id}`} aria-current={view === id ? "page" : undefined} onClick={() => setVisit(visit + 1)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={path} /></svg>
              {label}
            </a>
          ))}
        </nav>
      </header>
      <main ref={main} tabIndex={-1}>
        {data.problem && <p className="notice problem" role="alert">{data.problem}</p>}
        <View
          key={`${view}-${editing?.id ?? ""}-${visit}`}
          type={view.replace("add-", "")}
          data={data} actions={actions} days={days} setDays={setDays} focus={focus} setFocus={setFocus} go={go}
          editing={editing} edit={edit} remove={remove} setToast={setToast}
        />
      </main>
      <footer>
        <p>
          <strong>This is a test version. Please enter made-up information only.</strong> MyBP keeps
          records and points out possible patterns. It does not diagnose, and it does not replace your
          doctor. Never change your medicine because of something you see here. Entries stay in this
          browser and are not sent anywhere.
        </p>
      </footer>
      <div className="toast-area" role="status">
        {toast && (
          <div className="toast">
            {toast.text}
            {toast.undo && (
              <button type="button" onClick={() => { toast.undo(); setToast(null); }}>Undo</button>
            )}
          </div>
        )}
      </div>
    </>
  );
}
