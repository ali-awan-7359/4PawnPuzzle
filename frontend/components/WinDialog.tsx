"use client";

import confetti from "canvas-confetti";
import { useEffect, useRef } from "react";
import { SHORTEST_SOLUTION } from "@/lib/puzzle";

/** Lets the final capture land before the dialog covers the board. */
const OPEN_DELAY = 450;

interface Props {
  moves: number;
  /** The solution played at least one of the moves. */
  assisted: boolean;
  onRestart: () => void;
}

function message(moves: number, assisted: boolean) {
  if (assisted) {
    return `That’s all four pawns in ${moves} moves. Now try it without the solution.`;
  }
  const result = `You captured all four pawns in ${moves} moves.`;
  return moves > SHORTEST_SOLUTION
    ? `${result} It can be done in ${SHORTEST_SOLUTION}.`
    : `${result} That’s the shortest solution there is.`;
}

/** Mount this when the puzzle is solved. It opens itself. */
export default function WinDialog({ moves, assisted, onRestart }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let burst: confetti.CreateTypes | undefined;
    const timer = setTimeout(() => {
      dialogRef.current?.showModal();
      if (!canvasRef.current) return;
      // A canvas inside the dialog stays sharp, above the blurred backdrop.
      burst = confetti.create(canvasRef.current, {
        resize: true,
        disableForReducedMotion: true,
      });
      burst({ particleCount: 160, spread: 80, origin: { y: 0.6 } });
    }, OPEN_DELAY);

    return () => {
      clearTimeout(timer);
      burst?.reset();
    };
  }, []);

  return (
    <dialog ref={dialogRef} className="win" aria-labelledby="win-title">
      <canvas ref={canvasRef} aria-hidden="true" />
      <div className="win-card">
        <h2 id="win-title" className="text-4xl font-extrabold tracking-tight">
          {assisted ? "Solved" : "Victory!"}
        </h2>
        <p className="mt-3 text-lg text-pretty">
          {message(moves, assisted)}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" className="button button-dark" onClick={onRestart}>
            Play again
          </button>
          <button
            type="button"
            className="button button-outline"
            onClick={() => dialogRef.current?.close()}
          >
            View board
          </button>
        </div>
      </div>
    </dialog>
  );
}
