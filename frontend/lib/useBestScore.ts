import { useSyncExternalStore } from "react";

const KEY = "four-pawn-puzzle:best";
const listeners = new Set<() => void>();

// Storage can throw, for example when the browser blocks site data.
function read(): number | null {
  try {
    const value = Number(localStorage.getItem(KEY));
    return Number.isInteger(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function recordScore(moves: number) {
  const best = read();
  if (best !== null && best <= moves) return;
  try {
    localStorage.setItem(KEY, String(moves));
  } catch {
    return;
  }
  listeners.forEach((listener) => listener());
}

export const useBestScore = () =>
  useSyncExternalStore(subscribe, read, () => null);
