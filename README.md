# ♟️ 4 Pawn Puzzle

A chess puzzle on a broken 17-square board. Capture all four black pawns.

**Play it: https://4pawnpuzzle.vercel.app**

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

Your best score is saved in your browser.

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
│   └── WinDialog.tsx     Victory message and confetti
└── lib/
    ├── puzzle.ts         Board, move rules and game state
    └── useBestScore.ts   Saved best score
```

## Credits

Inspired by **@Puzzleguy** on YouTube. Piece artwork from
[SVG Repo](https://www.svgrepo.com).

Made by [@ali-awan-7359](https://github.com/ali-awan-7359).
Open source under the MIT License.
