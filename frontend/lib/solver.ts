import {
  getPaths,
  pieceAt,
  SQUARES,
  squareName,
  type Kind,
  type Move,
  type Piece,
} from "./puzzle.ts";

/*
 * A position is a string with one character per square, in SQUARES order.
 * Pieces of the same kind are interchangeable, so this also merges positions
 * that only differ in which rook is which.
 */
const EMPTY = ".";
const TARGET = "x";
const LETTERS: Record<Kind, string> = {
  pawn: "p",
  knight: "n",
  bishop: "b",
  rook: "r",
};

interface IndexPath {
  squares: readonly number[];
  canMove: boolean;
  canCapture: boolean;
}

const INDEX = new Map(SQUARES.map((square, i) => [squareName(square), i]));

/** Paths by piece letter, then by square index. */
const PATHS = new Map<string, IndexPath[][]>(
  (Object.keys(LETTERS) as Kind[]).map((kind) => [
    LETTERS[kind],
    SQUARES.map((from) =>
      getPaths(kind, from).map((path) => ({
        ...path,
        squares: path.squares.map((to) => INDEX.get(squareName(to))!),
      })),
    ),
  ]),
);

const encode = (pieces: readonly Piece[]) =>
  SQUARES.map((square) => {
    const piece = pieceAt(pieces, square);
    if (!piece) return EMPTY;
    return piece.color === "b" ? TARGET : LETTERS[piece.kind];
  }).join("");

function play(position: string, from: number, to: number) {
  const next = position.split("");
  next[to] = next[from]!;
  next[from] = EMPTY;
  return next.join("");
}

/** Every legal move, as a pair of square indexes. */
function* moves(position: string): Generator<[number, number]> {
  for (let from = 0; from < position.length; from++) {
    for (const path of PATHS.get(position[from]!)?.[from] ?? []) {
      for (const to of path.squares) {
        const occupant = position[to];
        if (occupant !== EMPTY) {
          if (path.canCapture && occupant === TARGET) yield [from, to];
          break;
        }
        if (path.canMove) yield [from, to];
      }
    }
  }
}

interface Step {
  previous: string;
  from: number;
  to: number;
}

/**
 * Finds a shortest way to capture every pawn, or null if there is none.
 * Breadth-first, and small enough to search completely.
 */
export function solve(pieces: readonly Piece[]): Move[] | null {
  const start = encode(pieces);
  const reached = new Map<string, Step | null>([[start, null]]);

  // A Map keeps insertion order and also visits entries added on the way.
  for (const position of reached.keys()) {
    if (!position.includes(TARGET)) {
      const solution: Move[] = [];
      let step = reached.get(position);
      while (step) {
        solution.push({ from: SQUARES[step.from]!, to: SQUARES[step.to]! });
        step = reached.get(step.previous);
      }
      return solution.reverse();
    }
    for (const [from, to] of moves(position)) {
      const next = play(position, from, to);
      if (!reached.has(next)) reached.set(next, { previous: position, from, to });
    }
  }
  return null;
}
