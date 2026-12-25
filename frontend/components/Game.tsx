"use client";

import { useEffect, useReducer } from "react";
import Board from "./Board";
import SolutionControl from "./SolutionControl";
import WinDialog from "./WinDialog";
import {
  gameReducer,
  INITIAL_STATE,
  pawnsLeft,
  SHORTEST_SOLUTION,
  squareName,
} from "@/lib/puzzle";
import { recordScore, useBestScore } from "@/lib/useBestScore";
import { useSolution } from "@/lib/useSolution";

export default function Game() {
  const [state, dispatch] = useReducer(gameReducer, INITIAL_STATE);
  useSolution(state, dispatch);
  const best = useBestScore();
  const moves = state.history.length;
  const remaining = pawnsLeft(state.pieces);
  const won = remaining === 0;

  useEffect(() => {
    if (won && !state.assisted) recordScore(moves);
  }, [won, moves, state.assisted]);

  const stats = [
    ["Pawns left", remaining],
    ["Moves", moves],
    ["Your best", best ?? "–"],
    ["Shortest", SHORTEST_SOLUTION],
  ] as const;

  return (
    <main className="layout">
      <header className="intro">
        <h1 className="title">Capture the Pawns!</h1>
        <p className="mt-3 max-w-[38ch] text-pretty text-sage lg:mt-5 lg:text-lg">
          Take all four black pawns. Only white moves, and only the knight can
          jump the gap.
        </p>
      </header>

      <div className="play">
        <Board state={state} dispatch={dispatch} />
        {/* Sits in the corner where a1 to c1 would be. */}
        <div className="controls">
          <button
            type="button"
            className="button button-light"
            disabled={moves === 0}
            onClick={() => dispatch({ type: "undo" })}
          >
            Undo
          </button>
          <button
            type="button"
            className="button button-ghost"
            disabled={moves === 0}
            onClick={() => dispatch({ type: "reset" })}
          >
            Reset
          </button>
        </div>
      </div>

      <div className="panel">
        <dl className="stats">
          {stats.map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-sage">{label}</dt>
              <dd className="text-2xl font-bold tabular-nums lg:text-4xl">
                {value}
              </dd>
            </div>
          ))}
        </dl>
        <SolutionControl
          solution={state.solution}
          disabled={won}
          dispatch={dispatch}
        />
      </div>

      <p className="sr-only" role="status">
        {state.lastMove &&
          `Moved ${squareName(state.lastMove.from)} to ${squareName(state.lastMove.to)}. Pawns left: ${remaining}.`}
      </p>

      {won && (
        <WinDialog
          moves={moves}
          assisted={state.assisted}
          onRestart={() => dispatch({ type: "reset" })}
        />
      )}
    </main>
  );
}
