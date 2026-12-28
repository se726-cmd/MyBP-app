import { useEffect, useRef, useState } from "react";

const FIRST = 5;

// The list behind a chart line's label: the overview, the names logged most,
// then everything, with a search box.
export default function RowMenu({ title, overview, names, allLabel, value, onPick, onClose }) {
  const box = useRef(null);
  const [all, setAll] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const dialog = box.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const wanted = query.trim().toLowerCase();
  const shown = all ? names.filter((n) => n.toLowerCase().includes(wanted)) : names.slice(0, FIRST);
  const option = (label, pick) => (
    <li key={label}>
      <button type="button" aria-pressed={value === pick} onClick={() => onPick(pick)}>{label}</button>
    </li>
  );
  return (
    <dialog
      ref={box} className="row-menu" aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => e.target === box.current && onClose()}
    >
      <div>
        <div className="row-menu-head">
          <h3>{title}</h3>
          <button type="button" className="link" onClick={onClose}>Close</button>
        </div>
        {all && (
          <input type="search" autoFocus aria-label="Search" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} />
        )}
        <ul>
          {!wanted && option(overview, null)}
          {shown.map((n) => option(n, n))}
        </ul>
        {all && wanted && !shown.length && <p className="hint">Nothing matches “{query.trim()}”.</p>}
        {!all && names.length > FIRST && <button type="button" className="link" onClick={() => setAll(true)}>{allLabel}</button>}
      </div>
    </dialog>
  );
}
