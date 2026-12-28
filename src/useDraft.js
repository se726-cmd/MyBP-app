import { useEffect, useState } from "react";

// Keeps a half-finished form if the page reloads. Gone when the tab closes.
export function useDraft(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      return { ...initial, ...JSON.parse(sessionStorage.getItem(key)) };
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch { /* drafts are optional */ }
  }, [key, value]);
  return [value, setValue];
}

export function clearDraft(key) {
  try {
    sessionStorage.removeItem(key);
  } catch { /* drafts are optional */ }
}
