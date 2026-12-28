import { useEffect, useState } from "react";
import { makeSample } from "./lib/sample.js";
import { createLocalStore, KEY } from "./lib/store.js";

function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    const blocked = () => {
      throw new Error("Storage is blocked");
    };
    return { getItem: blocked, setItem: blocked };
  }
}

const store = createLocalStore(browserStorage(), { sample: makeSample });
let show = () => {};

// Every store function, each refreshing the screen when it finishes.
export const actions = Object.fromEntries(
  Object.entries(store).map(([name, fn]) => [name, async (...args) => show(await fn(...args))]),
);

export function useEntries() {
  const [data, setData] = useState(null);
  useEffect(() => {
    show = setData;
    actions.load();
    // Pick up changes made in another tab.
    const onStorage = (event) => event.key === KEY && actions.load();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  return data;
}
