import { Cinzel, Geist, Geist_Mono } from "next/font/google";

// The theme's fonts (see globals.css, which maps them to font-sans, font-mono and
// font-display). Swap a font here and every screen follows.

const sans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const mono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Headings and moments: a carved-stone serif for the RPG feel.
const display = Cinzel({
  variable: "--font-cinzel",
  subsets: ["latin"],
  weight: ["600", "700"],
});

/** Class names that define the font variables; put them on <html>. */
export const fontVariables = `${sans.variable} ${mono.variable} ${display.variable}`;
