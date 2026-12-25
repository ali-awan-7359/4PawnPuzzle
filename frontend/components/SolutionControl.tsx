import type { Dispatch } from "react";
import type { GameAction, GameState } from "@/lib/puzzle";

interface Props {
  solution: GameState["solution"];
  disabled: boolean;
  dispatch: Dispatch<GameAction>;
}

function describe(solution: GameState["solution"]) {
  if (solution === null) return "";
  if (solution === "solving") return "Finding a solution…";
  if (solution === "none") {
    return "No win from here. Undo some pawn moves.";
  }
  return solution.length === 1
    ? "1 move to go"
    : `${solution.length} moves to go`;
}

export default function SolutionControl({ solution, disabled, dispatch }: Props) {
  const running = solution !== null && solution !== "none";

  return (
    <div className="solution">
      <button
        type="button"
        className="button button-ghost"
        disabled={disabled}
        onClick={() => dispatch({ type: running ? "stop" : "solve" })}
      >
        {running ? "Stop" : "Show solution"}
      </button>
      <p className="solution-note">{describe(solution)}</p>
    </div>
  );
}
