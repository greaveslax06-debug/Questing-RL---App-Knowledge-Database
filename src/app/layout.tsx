import type { Metadata, Viewport } from "next";
import { GameStateProvider } from "./_components/GameState";
import { SoundStage } from "./_components/Sound";
import { TabBar } from "./_components/TabBar";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Questing RL",
  description: "Level up your character by leveling up your life.",
};

// Lets the tab bar's background reach the bottom edge of phones with a home bar.
export const viewport: Viewport = { viewportFit: "cover", colorScheme: "dark", themeColor: "#0b0a0a" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fontVariables} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <GameStateProvider>
          {children}
          <TabBar />
          <SoundStage />
        </GameStateProvider>
      </body>
    </html>
  );
}
