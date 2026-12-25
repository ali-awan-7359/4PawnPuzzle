import { stored } from "./stored";

/** Colours for the northern lights, and for everything they shine on. */
export const SKIES = [
  { name: "Green", deep: "#12352f", light: "#8fb79a", inner: "#c4883c", accent: "#a5dabb" },
  { name: "Blue", deep: "#12304f", light: "#9cc4dd", inner: "#b9a27a", accent: "#a6d2f2" },
  { name: "Amber", deep: "#3a2a14", light: "#b08d4e", inner: "#a4541f", accent: "#e6c486" },
  { name: "Copper", deep: "#3a170b", light: "#a5562a", inner: "#6a3010", accent: "#ecb08c" },
] as const;

export type Sky = (typeof SKIES)[number];

/** Which of SKIES is showing. */
export const skyChoice = stored("four-pawn-puzzle:sky", (text) => {
  const index = Number(text);
  return index in SKIES ? index : 0;
});

export const soundOn = stored("four-pawn-puzzle:sound", (text) => text !== "false");

/** Fewest moves this player has won in, or 0 before their first win. */
export const bestScore = stored("four-pawn-puzzle:best", (text) => {
  const moves = Number(text);
  return Number.isInteger(moves) && moves > 0 ? moves : 0;
});

export function recordScore(moves: number) {
  const best = bestScore.get();
  if (!best || moves < best) bestScore.set(moves);
}
