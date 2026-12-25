export type Color = "w" | "b";
export type Kind = "pawn" | "knight" | "bishop" | "rook";

/** Row 0 is the top of the board (rank 6), column 0 is the a-file. */
export interface Square {
  row: number;
  col: number;
}

export interface Piece extends Square {
  /** Stable across moves, so the UI can animate a piece between squares. */
  id: string;
  color: Color;
  kind: Kind;
}

export interface Move {
  from: Square;
  to: Square;
}

export const ROWS = 6;
export const COLS = 4;

/** Fewest moves that capture all four pawns, found by exhaustive search. */
export const SHORTEST_SOLUTION = 25;

/** Rank 5 is missing entirely, and only d1 exists on rank 1. */
export function isPlayable({ row, col }: Square): boolean {
  if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return false;
  if (row === 1) return false;
  return row !== 5 || col === 3;
}

export const SQUARES: readonly Square[] = Array.from(
  { length: ROWS * COLS },
  (_, i) => ({ row: Math.floor(i / COLS), col: i % COLS }),
).filter(isPlayable);

export const sameSquare = (a: Square, b: Square) =>
  a.row === b.row && a.col === b.col;

export const squareName = ({ row, col }: Square) =>
  `${"abcd"[col]}${ROWS - row}`;

export const pieceAt = (pieces: readonly Piece[], square: Square) =>
  pieces.find((piece) => sameSquare(piece, square));

const SETUP: readonly (readonly [Color, Kind, row: number, cols: number])[] = [
  ["b", "pawn", 0, 4],
  ["w", "bishop", 2, 4],
  ["w", "rook", 3, 4],
  ["w", "pawn", 4, 3],
];

export const INITIAL_PIECES: readonly Piece[] = [
  ...SETUP.flatMap(([color, kind, row, cols]) =>
    Array.from({ length: cols }, (_, col) => ({
      id: `${color}-${kind}-${col}`,
      color,
      kind,
      row,
      col,
    })),
  ),
  { id: "w-knight", color: "w", kind: "knight", row: 5, col: 3 },
];

const ORTHOGONALS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const DIAGONALS = [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
const KNIGHT_JUMPS = [
  [2, 1], [2, -1], [-2, 1], [-2, -1],
  [1, 2], [1, -2], [-1, 2], [-1, -2],
] as const;

/** Squares a piece passes through in order, until something blocks it. */
export interface Path {
  squares: readonly Square[];
  canMove: boolean;
  canCapture: boolean;
}

/** Every path for a white piece on `from`, ignoring the other pieces. */
export function getPaths(kind: Kind, from: Square): Path[] {
  const path = (
    [dr, dc]: readonly [number, number],
    { reach = 1, canMove = true, canCapture = true } = {},
  ): Path => {
    const squares: Square[] = [];
    for (let step = 1; step <= reach; step++) {
      const to = { row: from.row + dr * step, col: from.col + dc * step };
      // Missing squares block sliding pieces.
      if (!isPlayable(to)) break;
      squares.push(to);
    }
    return { squares, canMove, canCapture };
  };

  switch (kind) {
    case "knight":
      return KNIGHT_JUMPS.map((jump) => path(jump));
    case "bishop":
      return DIAGONALS.map((step) => path(step, { reach: ROWS }));
    case "rook":
      return ORTHOGONALS.map((step) => path(step, { reach: ROWS }));
    case "pawn":
      return [
        path([-1, 0], { canCapture: false }),
        path([-1, -1], { canMove: false }),
        path([-1, 1], { canMove: false }),
      ];
  }
}

/** White moves alone in this puzzle, so black pieces never have a move. */
export function getLegalMoves(
  pieces: readonly Piece[],
  piece: Piece,
): Square[] {
  if (piece.color === "b") return [];

  const moves: Square[] = [];
  for (const { squares, canMove, canCapture } of getPaths(piece.kind, piece)) {
    for (const to of squares) {
      const occupant = pieceAt(pieces, to);
      if (occupant) {
        if (canCapture && occupant.color === "b") moves.push(to);
        break;
      }
      if (canMove) moves.push(to);
    }
  }
  return moves;
}

export function applyMove(
  pieces: readonly Piece[],
  id: string,
  to: Square,
): Piece[] {
  return pieces
    .filter((piece) => piece.id === id || !sameSquare(piece, to))
    .map((piece) =>
      piece.id === id ? { ...piece, row: to.row, col: to.col } : piece,
    );
}

export const pawnsLeft = (pieces: readonly Piece[]) =>
  pieces.filter((piece) => piece.color === "b").length;

/* ---------- Game state ---------- */

interface Position {
  pieces: readonly Piece[];
  lastMove: Move | null;
  /** True once the solution has played a move on the way here. */
  assisted: boolean;
}

export interface GameState extends Position {
  history: readonly Position[];
  selectedId: string | null;
  /** Solution moves still to play, or "none" if the position is lost. */
  solution: readonly Move[] | "solving" | "none" | null;
}

export type GameAction =
  | { type: "tap"; square: Square }
  | { type: "select"; id: string }
  | { type: "drop"; square: Square | null }
  | { type: "deselect" }
  | { type: "solve" }
  | { type: "show-solution"; solution: readonly Move[] | null }
  | { type: "play-next" }
  | { type: "stop" }
  | { type: "undo" }
  | { type: "reset" };

export const INITIAL_STATE: GameState = {
  pieces: INITIAL_PIECES,
  lastMove: null,
  assisted: false,
  history: [],
  selectedId: null,
  solution: null,
};

/** Plays the selected piece to `to`, or returns null if that is illegal. */
function tryMove(state: GameState, to: Square): GameState | null {
  const piece = state.pieces.find(({ id }) => id === state.selectedId);
  if (!piece) return null;
  const legal = getLegalMoves(state.pieces, piece);
  if (!legal.some((square) => sameSquare(square, to))) return null;

  return {
    pieces: applyMove(state.pieces, piece.id, to),
    lastMove: { from: { row: piece.row, col: piece.col }, to },
    assisted: state.assisted,
    history: [
      ...state.history,
      {
        pieces: state.pieces,
        lastMove: state.lastMove,
        assisted: state.assisted,
      },
    ],
    selectedId: null,
    solution: null,
  };
}

function playNext(state: GameState): GameState {
  if (!Array.isArray(state.solution)) return state;
  const [move, ...rest]: Move[] = state.solution;
  const piece = move && pieceAt(state.pieces, move.from);
  const moved = piece && tryMove({ ...state, selectedId: piece.id }, move.to);
  if (!moved) return { ...state, solution: null };
  return { ...moved, assisted: true, solution: rest.length ? rest : null };
}

export function gameReducer(current: GameState, action: GameAction): GameState {
  if (action.type === "play-next") return playNext(current);

  // Anything the player does takes over from the solution.
  const state = current.solution ? { ...current, solution: null } : current;

  switch (action.type) {
    case "undo": {
      const previous = state.history.at(-1);
      if (!previous) return state;
      return {
        ...previous,
        history: state.history.slice(0, -1),
        selectedId: null,
        solution: null,
      };
    }
    case "stop":
      return state;
    case "reset":
      return INITIAL_STATE;
    case "deselect":
      return { ...state, selectedId: null };
  }

  // The puzzle is over once every pawn is gone. Undo and reset still work.
  if (pawnsLeft(state.pieces) === 0) return state;

  switch (action.type) {
    case "solve":
      return { ...state, selectedId: null, solution: "solving" };
    case "show-solution":
      return {
        ...state,
        selectedId: null,
        solution: action.solution ?? "none",
      };
    case "select": {
      const piece = state.pieces.find(({ id }) => id === action.id);
      return piece?.color === "w" ? { ...state, selectedId: piece.id } : state;
    }
    case "drop":
      return (
        (action.square && tryMove(state, action.square)) ?? {
          ...state,
          selectedId: null,
        }
      );
    case "tap": {
      const moved = tryMove(state, action.square);
      if (moved) return moved;
      const piece = pieceAt(state.pieces, action.square);
      const selectable = piece?.color === "w" && piece.id !== state.selectedId;
      return { ...state, selectedId: selectable ? piece.id : null };
    }
  }
}
