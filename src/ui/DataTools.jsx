import { useState } from "react";
import { dayKey } from "../lib/dates.js";
import { count, toCsv } from "../lib/report.js";
import { clean } from "../lib/store.js";

const IN_PREVIEW = import.meta.env.MODE === "artifact";

function download(name, type, text) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function DataTools({ data, actions, setToast }) {
  const [message, setMessage] = useState("");
  const { problem, ...saved } = data;
  const hasSample = data.entries.some((e) => e.sample);

  const restore = async (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    try {
      const { data: backup, skipped } = clean(JSON.parse(await file.text()));
      await actions.restore(backup);
      setMessage(`Restored ${count(backup.entries.length, "entry", "entries")}.${skipped ? ` ${skipped} could not be read.` : ""}`);
    } catch {
      setMessage("That file is not a MyBP backup. Nothing was changed.");
    }
  };
  const erase = async () => {
    await actions.clear();
    setToast({ text: "Everything was deleted.", undo: () => actions.replace(saved) });
  };

  return (
    <>
      <h2>My data</h2>
      <p>
        {count(data.entries.length, "entry is", "entries are")} saved in this browser, on this device only. Clearing your
        browser’s data deletes them, so keep a backup.
      </p>
      {IN_PREVIEW ? <p className="caption">Downloading works on the real site, not in this preview.</p> : (
        <div className="actions">
          <button type="button" className="quiet" onClick={() => download(`mybp-backup-${dayKey(new Date())}.json`, "application/json", JSON.stringify(saved, null, 2))}>Download a backup</button>
          <button type="button" className="quiet" onClick={() => download(`mybp-${dayKey(new Date())}.csv`, "text/csv", `\ufeff${toCsv(data)}`)}>Download a spreadsheet</button>
        </div>
      )}
      <div className="field restore">
        <label htmlFor="restore-file">Restore from a backup file</label>
        <input id="restore-file" type="file" accept=".json,application/json" onChange={restore} />
      </div>
      <p role="status">{message}</p>
      <div className="actions">
        {hasSample
          ? <button type="button" className="quiet" onClick={actions.removeSamples}>Clear the sample entries</button>
          : <button type="button" className="quiet" onClick={actions.addSamples}>Add sample entries</button>}
        <button type="button" className="danger" onClick={erase}>Delete all my data</button>
      </div>
    </>
  );
}
