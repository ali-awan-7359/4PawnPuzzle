"use client";

import Link from "next/link";
import { useEffect, useReducer, useState, type CSSProperties } from "react";
import Board from "./Board";
import Settings from "./Settings";
import SolutionControl from "./SolutionControl";
import Stage from "./Stage";
import WinDialog from "./WinDialog";
import {
  gameReducer,
  INITIAL_STATE,
  pawnsLeft,
  SHORTEST_SOLUTION,
  squareName,
  type Square,
} from "@/lib/puzzle";
import { bestScore, recordScore, SKIES, skyChoice } from "@/lib/settings";
import { useSolution } from "@/lib/useSolution";

export default function Game() {
  const [state, dispatch] = useReducer(gameReducer, INITIAL_STATE);
  useSolution(state, dispatch);
  const best = bestScore.use();
  const sky = SKIES[skyChoice.use()];
  const [scene, setScene] = useState<"loading" | "3d" | "flat">("loading");
  const [begun, setBegun] = useState(false);
  const [focused, setFocused] = useState<Square | null>(null);
  const [viewMoved, setViewMoved] = useState(false);
  const [viewReset, setViewReset] = useState(0);
  const moves = state.history.length;
  const remaining = pawnsLeft(state.pieces);
  const won = remaining === 0;
  const playing = begun && scene !== "loading";

  useEffect(() => {
    if (won && !state.assisted) recordScore(moves);
  }, [won, moves, state.assisted]);

  const stats = [
    ["Pawns left", remaining],
    ["Moves", moves],
    ["Your best", best || "–"],
    ["Shortest", SHORTEST_SOLUTION],
  ] as const;

  return (
    <main
      className="game"
      data-playing={playing || undefined}
      data-scene={scene}
      style={{ "--accent": sky.accent, "--deep": sky.deep } as CSSProperties}
    >
      {scene !== "flat" && (
        <Stage
          state={state}
          dispatch={dispatch}
          sky={sky}
          focused={focused}
          begun={begun}
          viewReset={viewReset}
          onReady={() => setScene("3d")}
          onViewMoved={setViewMoved}
          onFail={() => setScene("flat")}
        />
      )}

      <header className="topbar">
        <h1 className="mr-auto font-medium">4 Pawn Puzzle</h1>
        <Settings />
      </header>

      {/* On the 3D board this is out of sight, for keyboards and screen readers. */}
      <div className="flat" inert={!playing}>
        <Board state={state} dispatch={dispatch} onFocusSquare={setFocused} />
      </div>

      <section className="intro" inert={playing}>
        <h2 className="intro-title">Capture the Pawns!</h2>
        <p className="mt-4 max-w-[36ch] text-pretty">
          Take all four black pawns. Only White moves, and only the knight can
          jump the gap.
        </p>
        <button
          type="button"
          className="button mt-6"
          disabled={begun}
          onClick={() => setBegun(true)}
        >
          {begun ? "Loading…" : "Play"}
        </button>
        <Link href="/solution" className="link mt-3">
          Rules and solution
        </Link>
      </section>

      <div className="hud" inert={!playing}>
        <dl className="stats">
          {stats.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <SolutionControl
          solution={state.solution}
          disabled={won}
          dispatch={dispatch}
        />
        <div className="controls">
          <button
            type="button"
            className="button"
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
            Restart
          </button>
        </div>
      </div>

      {playing && scene === "3d" && (
        <div className="hint">
          {viewMoved ? (
            <button
              type="button"
              className="link pointer-events-auto px-3"
              onClick={() => setViewReset((count) => count + 1)}
            >
              Reset view
            </button>
          ) : (
            moves === 0 &&
            !state.solution &&
            "Drag a piece to move it. Drag the sky to look around."
          )}
        </div>
      )}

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
