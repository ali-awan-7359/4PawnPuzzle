import { useEffect, type Dispatch } from "react";
import type { GameAction, GameState, Move } from "./puzzle";

const MOVE_INTERVAL = 900;

/** Solves the position when asked, then plays the solution move by move. */
export function useSolution(
  { solution, pieces }: GameState,
  dispatch: Dispatch<GameAction>,
) {
  useEffect(() => {
    if (solution !== "solving") return;
    const worker = new Worker(new URL("./solver.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = (event: MessageEvent<Move[] | null>) =>
      dispatch({ type: "show-solution", solution: event.data });
    worker.onerror = () => dispatch({ type: "stop" });
    worker.postMessage(pieces);
    return () => worker.terminate();
  }, [solution, pieces, dispatch]);

  useEffect(() => {
    if (!Array.isArray(solution)) return;
    const timer = setTimeout(
      () => dispatch({ type: "play-next" }),
      MOVE_INTERVAL,
    );
    return () => clearTimeout(timer);
  }, [solution, dispatch]);
}
