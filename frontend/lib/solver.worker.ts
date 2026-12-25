import type { Piece } from "./puzzle.ts";
import { solve } from "./solver.ts";

// Runs off the main thread, because a hard position can take a second or more.
self.onmessage = (event: MessageEvent<readonly Piece[]>) => {
  self.postMessage(solve(event.data));
};
