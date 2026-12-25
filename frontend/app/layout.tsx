import type { Metadata, Viewport } from "next";
import { Host_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const grotesk = Host_Grotesk({
  subsets: ["latin"],
  variable: "--font-grotesk",
});

export const metadata: Metadata = {
  title: "4 Pawn Puzzle",
  description:
    "A 3D chess puzzle on a broken stone board under the northern lights. Capture all four black pawns when only the knight can jump the gap.",
};

export const viewport: Viewport = {
  themeColor: "#030407",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={grotesk.variable}>
      <body>{children}</body>
    </html>
  );
}
