import assert from "node:assert/strict";
import { test } from "node:test";
import {
  gameReducer,
  getLegalMoves,
  INITIAL_PIECES,
  INITIAL_STATE,
  pawnsLeft,
  pieceAt,
  SHORTEST_SOLUTION,
  SQUARES,
  squareName,
  type GameState,
  type Piece,
} from "./puzzle.ts";
import { solve } from "./solver.ts";

const SOLUTION =
  "d3d2 c3d3 b3c3 b2b3 d1b2 d2d1 d3d2 c4d3 c3c4 d4c3 c4d4 b2c4 c4b6 " +
  "b6c4 c4d6 d6c4 c4b2 d3c4 b2d3 c3b2 b4c3 d3b4 b4a6 a6b4 b4c6";

const square = (name: string) => {
  const found = SQUARES.find((s) => squareName(s) === name);
  assert.ok(found, `${name} is not on the board`);
  return found;
};

const tap = (state: GameState, ...names: string[]) =>
  names.reduce(
    (next, name) => gameReducer(next, { type: "tap", square: square(name) }),
    state,
  );

const movesFrom = (name: string, pieces: readonly Piece[] = INITIAL_PIECES) => {
  const piece = pieceAt(pieces, square(name));
  assert.ok(piece);
  return getLegalMoves(pieces, piece).map(squareName).sort();
};

const lone = (kind: Piece["kind"], name: string): Piece[] => [
  { id: "x", color: "w", kind, ...square(name) },
];

test("the board has 17 squares", () => {
  assert.equal(SQUARES.length, 17);
});

test("opening moves", () => {
  assert.deepEqual(movesFrom("d3"), ["d2"]);
  assert.deepEqual(movesFrom("c3"), []);
  assert.deepEqual(movesFrom("d1"), []);
  assert.deepEqual(movesFrom("a6"), [], "black never moves");
});

test("only the knight crosses the gap", () => {
  assert.deepEqual(movesFrom("b4", lone("rook", "b4")), [
    "a4", "b2", "b3", "c4", "d4",
  ]);
  assert.deepEqual(movesFrom("b4", lone("bishop", "b4")), [
    "a3", "c3", "d2",
  ]);
  assert.deepEqual(movesFrom("b4", lone("pawn", "b4")), []);
  assert.deepEqual(movesFrom("b4", lone("knight", "b4")), [
    "a2", "a6", "c2", "c6", "d3",
  ]);
});

test("the known shortest solution wins", () => {
  const moves = SOLUTION.split(" ");
  assert.equal(moves.length, SHORTEST_SOLUTION);
  let state = INITIAL_STATE;
  moves.forEach((move, i) => {
    state = tap(state, move.slice(0, 2), move.slice(2));
    assert.equal(state.history.length, i + 1, `${move} should be legal`);
  });
  assert.equal(pawnsLeft(state.pieces), 0);
  assert.equal(tap(state, "c6"), state, "no moves after winning");
  assert.equal(pawnsLeft(gameReducer(state, { type: "undo" }).pieces), 1);
});

test("tapping another piece switches the selection", () => {
  const state = tap(INITIAL_STATE, "a3", "d3");
  assert.equal(state.selectedId, "w-rook-3");
  assert.equal(tap(state, "d3").selectedId, null);
});

test("undo restores the position and clears the selection", () => {
  const state = gameReducer(tap(INITIAL_STATE, "d3", "d2", "d4"), {
    type: "undo",
  });
  assert.deepEqual(state, INITIAL_STATE);
});

test("dropping on an illegal square changes nothing", () => {
  const held = tap(INITIAL_STATE, "d3");
  for (const target of [null, square("a6")]) {
    assert.deepEqual(
      gameReducer(held, { type: "drop", square: target }),
      INITIAL_STATE,
    );
  }
});

test("the solver finds a shortest solution, and it plays to a win", () => {
  const solution = solve(INITIAL_PIECES);
  assert.equal(solution?.length, SHORTEST_SOLUTION);
  let state = gameReducer(INITIAL_STATE, { type: "show-solution", solution });
  for (let i = 0; i < SHORTEST_SOLUTION; i++) {
    state = gameReducer(state, { type: "play-next" });
  }
  assert.equal(pawnsLeft(state.pieces), 0);
  assert.equal(state.solution, null);
  assert.equal(state.assisted, true);
});

test("the solver continues from the current position", () => {
  const state = tap(INITIAL_STATE, "d3", "d2", "c3", "d3");
  assert.equal(solve(state.pieces)?.length, SHORTEST_SOLUTION - 2);
});

test("a lost position has no solution", () => {
  // Found by random play: the pawns have advanced too far.
  const lost = tap(
    INITIAL_STATE,
    ..."d3d2 c4d3 c3c4 b3c3 a3b3 a2a3".match(/[a-d]\d/g)!,
  );
  assert.equal(lost.history.length, 6);
  assert.equal(solve(lost.pieces), null);
  const state = gameReducer(lost, { type: "show-solution", solution: null });
  assert.equal(state.solution, "none");
  assert.equal(gameReducer(state, { type: "undo" }).solution, null);
});

test("touching the board stops the solution, and undo clears the help", () => {
  const solution = solve(INITIAL_PIECES);
  let state = gameReducer(INITIAL_STATE, { type: "show-solution", solution });
  state = gameReducer(state, { type: "play-next" });
  assert.equal(tap(state, "a3").solution, null);
  assert.deepEqual(gameReducer(state, { type: "undo" }), INITIAL_STATE);
});
