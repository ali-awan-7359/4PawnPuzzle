"use client";

import {
  useRef,
  useState,
  type Dispatch,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import PieceIcon from "./PieceIcon";
import {
  COLS,
  getLegalMoves,
  isPlayable,
  pieceAt,
  ROWS,
  sameSquare,
  SQUARES,
  squareName,
  type GameAction,
  type GameState,
  type Square,
} from "@/lib/puzzle";

const DRAG_THRESHOLD = 6;

const ARROWS: Record<string, readonly [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

interface Drag {
  id: string;
  dx: number;
  dy: number;
}

interface Props {
  state: GameState;
  dispatch: Dispatch<GameAction>;
  /** Told which square the keyboard is on, or null when it leaves. */
  onFocusSquare?: (square: Square | null) => void;
}

export default function Board({ state, dispatch, onFocusSquare }: Props) {
  const { pieces, selectedId, lastMove } = state;
  const boardRef = useRef<HTMLDivElement>(null);
  const press = useRef<{ id: string; x: number; y: number } | null>(null);
  const justDragged = useRef(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [focusSquare, setFocusSquare] = useState<Square>({ row: 3, col: 3 });

  const selected = pieces.find(({ id }) => id === selectedId);
  const targets = selected ? getLegalMoves(pieces, selected) : [];

  function squareFromPoint(x: number, y: number): Square | null {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const square = {
      row: Math.floor(((y - rect.top) / rect.height) * ROWS),
      col: Math.floor(((x - rect.left) / rect.width) * COLS),
    };
    return isPlayable(square) ? square : null;
  }

  function handlePointerDown(event: PointerEvent, square: Square) {
    const piece = pieceAt(pieces, square);
    if (event.button !== 0 || !event.isPrimary || piece?.color !== "w") return;
    event.currentTarget.setPointerCapture(event.pointerId);
    press.current = { id: piece.id, x: event.clientX, y: event.clientY };
  }

  function handlePointerMove(event: PointerEvent) {
    if (!press.current || !event.isPrimary) return;
    const { id, x, y } = press.current;
    const dx = event.clientX - x;
    const dy = event.clientY - y;
    if (!drag) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      dispatch({ type: "select", id });
    }
    setDrag({ id, dx, dy });
  }

  function endPress(event: PointerEvent, square: Square | null) {
    if (!event.isPrimary) return;
    press.current = null;
    if (!drag) return;
    dispatch({ type: "drop", square });
    setDrag(null);
    // The browser still sends a click after a drag. Ignore that one.
    justDragged.current = true;
    setTimeout(() => (justDragged.current = false));
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") return dispatch({ type: "deselect" });
    const step = ARROWS[event.key];
    if (!step) return;
    event.preventDefault();
    // Step over missing squares, so the arrow keys can cross the gap.
    for (let i = 1; i < ROWS; i++) {
      const next = {
        row: focusSquare.row + step[0] * i,
        col: focusSquare.col + step[1] * i,
      };
      if (!isPlayable(next)) continue;
      boardRef.current
        ?.querySelector<HTMLElement>(`[data-square="${squareName(next)}"]`)
        ?.focus();
      return;
    }
  }

  return (
    <div
      ref={boardRef}
      className="board"
      role="group"
      aria-label="Puzzle board"
      onKeyDown={handleKeyDown}
    >
      {/* Wooden base, in the shape of the squares that exist. */}
      <div className="base" aria-hidden="true">
        <div className="slab" style={{ gridArea: "1 / 1 / 2 / 5" }} />
        <div className="slab" style={{ gridArea: "3 / 1 / 6 / 5" }} />
        <div className="slab" style={{ gridArea: "5 / 4 / 7 / 5" }} />
      </div>

      {SQUARES.map((square) => {
        const name = squareName(square);
        const piece = pieceAt(pieces, square);
        const isTarget = targets.some((target) => sameSquare(target, square));
        const isLast =
          lastMove !== null &&
          (sameSquare(lastMove.from, square) || sameSquare(lastMove.to, square));
        const label = [
          name,
          piece
            ? `${piece.color === "w" ? "white" : "black"} ${piece.kind}`
            : "empty",
          isTarget && (piece ? "can capture" : "can move here"),
        ];

        return (
          <button
            key={name}
            type="button"
            className="square"
            data-square={name}
            data-shade={(square.row + square.col) % 2 ? "dark" : "light"}
            data-piece={piece?.color}
            data-selected={(piece && piece.id === selectedId) || undefined}
            data-target={isTarget ? (piece ? "capture" : "move") : undefined}
            data-last={isLast || undefined}
            aria-label={label.filter(Boolean).join(", ")}
            aria-pressed={piece ? piece.id === selectedId : undefined}
            tabIndex={sameSquare(square, focusSquare) ? 0 : -1}
            style={{ gridRow: square.row + 1, gridColumn: square.col + 1 }}
            onFocus={(event) => {
              setFocusSquare(square);
              if (event.currentTarget.matches(":focus-visible")) {
                onFocusSquare?.(square);
              }
            }}
            onBlur={() => onFocusSquare?.(null)}
            onClick={() => {
              if (!justDragged.current) dispatch({ type: "tap", square });
            }}
            onPointerDown={(event) => handlePointerDown(event, square)}
            onPointerMove={handlePointerMove}
            onPointerUp={(event) =>
              endPress(event, squareFromPoint(event.clientX, event.clientY))
            }
            onPointerCancel={(event) => endPress(event, null)}
          />
        );
      })}

      {pieces.map(({ id, color, kind, row, col }) => {
        const held = drag?.id === id ? drag : null;
        return (
          <div
            key={id}
            className="piece"
            data-held={held ? true : undefined}
            style={{
              transform: `translate(calc(${col * 100}% + ${held?.dx ?? 0}px), calc(${row * 100}% + ${held?.dy ?? 0}px))`,
            }}
          >
            <PieceIcon color={color} kind={kind} />
          </div>
        );
      })}
    </div>
  );
}
