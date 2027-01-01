import type { Metadata } from "next";
import Link from "next/link";
import {
  applyMove,
  INITIAL_PIECES,
  pawnsLeft,
  pieceAt,
  SHORTEST_SOLUTION,
  squareName,
} from "@/lib/puzzle";
import { solve } from "@/lib/solver";

const title = "4 Pawn Puzzle solution and rules";
const description = `The rules of the 4 Pawn Puzzle and a full solution in ${SHORTEST_SOLUTION} moves, the fewest possible. Capture all four black pawns when only the knight can jump the gap.`;
const image = "https://ali-awan.vercel.app/og/4-pawn-puzzle.jpg";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/solution" },
  openGraph: {
    type: "article",
    url: "/solution",
    siteName: "4 Pawn Puzzle",
    title,
    description,
    images: [image],
  },
  twitter: { card: "summary_large_image", title, description, images: [image] },
};

/** The shortest solution in words, worked out when the site is built. */
function describeSolution() {
  let pieces = INITIAL_PIECES;
  return (solve(pieces) ?? []).map(({ from, to }) => {
    const piece = pieceAt(pieces, from)!;
    const captured = pieceAt(pieces, to) !== undefined;
    pieces = applyMove(pieces, piece.id, to);
    const left = pawnsLeft(pieces);
    const move = `${piece.kind[0]!.toUpperCase()}${piece.kind.slice(1)} ${squareName(from)} to ${squareName(to)}`;
    return captured ? `${move}, capturing a pawn (${left} left)` : move;
  });
}

export default function SolutionPage() {
  return (
    <main className="mx-auto max-w-[62ch] px-5 py-10 sm:py-16">
      <Link href="/" className="link">
        Play the puzzle
      </Link>
      <h1 className="mt-8 text-4xl font-medium text-balance">
        4 Pawn Puzzle: rules and solution
      </h1>
      <p className="mt-4">
        The 4 Pawn Puzzle is a one-player chess puzzle, also called the four
        pawns puzzle. The goal is to capture all four black pawns in as few
        moves as you can.
      </p>

      <h2 className="mt-10 text-2xl font-medium">Rules</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5">
        <li>Only White moves. The black pawns stay on rank 6.</li>
        <li>
          White has four bishops on rank 4, four rooks on rank 3, pawns on a2,
          b2 and c2, and a knight on d1.
        </li>
        <li>
          Rank 5 is missing, and so are a1, b1 and c1. Bishops, rooks and pawns
          can&rsquo;t cross the gap. The knight can jump over it.
        </li>
        <li>
          Pieces otherwise move as in normal chess. Pawns only move one square
          at a time.
        </li>
      </ul>

      <h2 className="mt-10 text-2xl font-medium">
        Solution in {SHORTEST_SOLUTION} moves
      </h2>
      <p className="mt-3">
        A computer search of every position shows that {SHORTEST_SOLUTION} moves
        is the fewest possible. The trick is to clear a way out for the knight,
        because no other piece can reach the black pawns.
      </p>
      <details className="mt-4">
        <summary className="cursor-pointer underline underline-offset-4">
          Show all {SHORTEST_SOLUTION} moves
        </summary>
        <ol className="mt-4 list-decimal space-y-1 pl-8">
          {describeSolution().map((move, i) => (
            <li key={i}>{move}</li>
          ))}
        </ol>
      </details>
    </main>
  );
}
