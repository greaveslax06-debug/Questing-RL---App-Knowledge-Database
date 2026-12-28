import { Barlow, Grenze, Roboto } from "next/font/google";

// The theme's fonts (see globals.css, which maps them to font-sans and font-display).
// Swap a font here and every screen follows.

// Text and labels.
const sans = Barlow({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
});

// Headings, big numbers and main buttons.
const display = Grenze({
  variable: "--font-grenze",
  subsets: ["latin"],
  weight: ["600", "700"],
});

// Google's own sign-in button only: Google's branding guidelines set it in Roboto Medium.
const google = Roboto({
  variable: "--font-roboto",
  subsets: ["latin"],
  weight: ["500"],
});

/** Class names that define the font variables; put them on <html>. */
export const fontVariables = `${sans.variable} ${display.variable} ${google.variable}`;
