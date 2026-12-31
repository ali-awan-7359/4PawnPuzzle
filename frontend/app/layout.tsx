import type { Metadata, Viewport } from "next";
import { Host_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const grotesk = Host_Grotesk({
  subsets: ["latin"],
  variable: "--font-grotesk",
});

const url = "https://4pawnpuzzle.vercel.app/";
const title = "4 Pawn Puzzle: free online chess puzzle in 3D";
const description =
  "Play the 4 Pawn Puzzle free in your browser. Capture all four black pawns when only the knight can jump the gap. The shortest solution takes 25 moves.";
const image = "https://ali-awan.vercel.app/og/4-pawn-puzzle.jpg";

export const metadata: Metadata = {
  metadataBase: new URL(url),
  title,
  description,
  applicationName: "4 Pawn Puzzle",
  authors: [{ name: "Muhammad Ali Awan", url: "https://ali-awan.vercel.app" }],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "4 Pawn Puzzle",
    title,
    description,
    images: [image],
  },
  twitter: { card: "summary_large_image", title, description, images: [image] },
  verification: { google: "Rgnl8vuaPsRLuoVqouL7LsAvinMDOU1XSqdTPwzPaVE" },
};

const structuredData = {
  "@context": "https://schema.org",
  "@type": ["VideoGame", "WebApplication"],
  name: "4 Pawn Puzzle",
  alternateName: ["Four Pawn Puzzle", "4PawnPuzzle"],
  url,
  description,
  image,
  genre: "Chess puzzle",
  applicationCategory: "GameApplication",
  operatingSystem: "Any",
  offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
  author: {
    "@type": "Person",
    name: "Muhammad Ali Awan",
    url: "https://ali-awan.vercel.app",
  },
};

export const viewport: Viewport = {
  themeColor: "#030407",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={grotesk.variable}>
      <body>
        {children}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </body>
    </html>
  );
}
