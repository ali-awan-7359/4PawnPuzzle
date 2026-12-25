import { useSyncExternalStore } from "react";

/** A small value kept in this browser, and shared by everything that reads it. */
export function stored<T>(key: string, parse: (text: string | null) => T) {
  const listeners = new Set<() => void>();
  const fallback = parse(null);
  // Storage can throw, for example when the browser blocks site data.
  let unsaved: T | undefined;

  function get(): T {
    try {
      return unsaved ?? parse(localStorage.getItem(key));
    } catch {
      return unsaved ?? fallback;
    }
  }

  function set(value: T) {
    try {
      localStorage.setItem(key, String(value));
      unsaved = undefined;
    } catch {
      unsaved = value;
    }
    listeners.forEach((listener) => listener());
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    window.addEventListener("storage", listener);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", listener);
    };
  }

  return {
    get,
    set,
    use: () => useSyncExternalStore(subscribe, get, () => fallback),
  };
}
