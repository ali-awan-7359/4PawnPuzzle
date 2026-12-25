# ♟️ 4 Pawn Puzzle

A chess puzzle on a broken 17-square board. Capture all four black pawns.

**Play it: https://4pawnpuzzle.vercel.app**

<p>
  <img src="docs/desktop.png" alt="The puzzle on a desktop, with the knight selected and two pawns it can capture marked in red" height="380">
  <img src="docs/phone.png" alt="The starting position on a phone" height="380">
</p>

## Features

- **Show solution:** plays a shortest solution from any position, or tells you
  if it can no longer be won
- Drag, tap or keyboard controls, on desktop and mobile
- Legal moves, captures and the last move marked on the board
- Undo and reset
- Move counter and saved best score, to compare with the 25-move minimum

## Rules

- Only White moves. The black pawns stay where they are.
- Rank 5 is missing, and so are a1, b1 and c1. Bishops, rooks and pawns can't
  cross missing squares. The knight can jump over them.
- Pieces otherwise move as in normal chess. Pawns only move one square at a time.

The shortest solution takes 25 moves, found by exhaustive search.

## Controls

- **Mouse or touch:** drag a piece, or tap it and then tap a marked square.
- **Keyboard:** arrow keys to move around the board, Enter to pick up and place,
  Escape to cancel.

**Show solution** plays a shortest solution from the current position, or tells
you if that position can no longer be won. Any move you make takes over from it.

Your best score is saved in your browser. Games that use the solution don't
count.

## Development

Built with Next.js, TypeScript and Tailwind CSS. Needs Node.js 22.18 or newer.

```bash
git clone https://github.com/ali-awan-7359/4PawnPuzzle.git
cd 4PawnPuzzle/frontend
npm install
npm run dev
```

Then open http://localhost:3000.

| Command | What it does |
| --- | --- |
| `npm run build` | Production build |
| `npm test` | Tests for the rules and the 25-move solution |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript |

```
frontend/
├── app/                  Page, layout and styles
├── components/
│   ├── Game.tsx          Page content, score and controls
│   ├── Board.tsx         Squares, pieces, drag and keyboard input
│   ├── PieceIcon.tsx     Piece artwork
│   ├── SolutionControl.tsx  Show solution button and status
│   └── WinDialog.tsx     Victory message and confetti
└── lib/
    ├── puzzle.ts         Board, move rules and game state
    ├── solver.ts         Finds a shortest solution (run by solver.worker.ts)
    ├── useSolution.ts    Plays the solution on the board
    └── useBestScore.ts   Saved best score
```

## Credits

Inspired by **@Puzzleguy** on YouTube. Piece artwork from
[SVG Repo](https://www.svgrepo.com).

Made by [@ali-awan-7359](https://github.com/ali-awan-7359).
Open source under the MIT License.
