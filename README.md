# ♟️ 4 Pawn Puzzle

A 3D chess puzzle on a broken stone board, floating under the northern lights.
Capture all four black pawns.

**Play it: https://4pawnpuzzle.vercel.app**

<p>
  <img src="docs/desktop.png" alt="The opening shot: a carved stone knight beside the board, under green northern lights" height="380">
  <img src="docs/phone.png" alt="The 3D board on a phone, with the knight selected and two pawns it can capture ringed in red" height="380">
</p>

## Features

- **3D board:** hand-carved pieces, squares that ripple when a piece lands, and
  pawns that shatter when they're captured
- **Free camera:** turn the board, look from any side and zoom in
- **Four skies:** pick a colour for the northern lights, and it lights the whole
  scene
- **Sound:** made live in the browser, with a switch to turn it off
- **Show solution:** plays a shortest solution from any position, or tells you
  if it can no longer be won
- Drag, tap or keyboard controls, on desktop and mobile, with a flat board where
  3D isn't available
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
- **Camera:** drag anywhere else to turn it. Scroll or pinch to zoom.
- **Keyboard:** Tab to the board, then arrow keys to move around the board, Enter to pick up and place,
  Escape to cancel.

**Show solution** plays a shortest solution from the current position, or tells
you if that position can no longer be won. Any move you make takes over from it.

Your best score is saved in your browser. Games that use the solution don't
count.

## Development

Built with Next.js, TypeScript, three.js and Tailwind CSS. Needs Node.js 22.18 or newer.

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
│   ├── Stage.tsx         Loads the 3D scene and keeps it in step with the game
│   ├── Board.tsx         Flat board: keyboard, screen readers and no-3D fallback
│   ├── Settings.tsx      Sky colours and sound switch
│   ├── PieceIcon.tsx     Flat piece artwork
│   ├── SolutionControl.tsx  Show solution button and status
│   └── WinDialog.tsx     Victory message and confetti
├── scene/
│   ├── stage.ts          Pieces, marks, lighting and the frame loop
│   ├── camera.ts         Opening shot and orbiting
│   ├── pointer.ts        Sorts input into taps, drags and camera moves
│   ├── ground.ts         The floating squares
│   ├── debris.ts         Fragments, sparks and dust
│   ├── scenery.ts        Sky, stars and stone
│   ├── carve.ts          Piece shapes
│   └── sound.ts          Sound effects
└── lib/
    ├── puzzle.ts         Board, move rules and game state
    ├── solver.ts         Finds a shortest solution (run by solver.worker.ts)
    ├── useSolution.ts    Plays the solution on the board
    ├── settings.ts       Sky, sound and best score
    └── stored.ts         Values saved in the browser
```

## Credits

Inspired by **@Puzzleguy** on YouTube. The 3D scene grew out of the one on
[my portfolio](https://ali-awan.vercel.app). Flat piece artwork from
[SVG Repo](https://www.svgrepo.com).

Made by [@ali-awan-7359](https://github.com/ali-awan-7359).
Open source under the MIT License.
