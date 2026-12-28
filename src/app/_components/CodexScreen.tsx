"use client";

import Link from "next/link";
import { CodexText } from "./Codex";
import { SheetScreen } from "./SheetScreen";
import { Card, Panel, buttonClass } from "./ui";

// Kren's Codex: every entry the character's level has opened.

export function CodexScreen() {
  return (
    <SheetScreen loading="Opening the Codex…">
      {(sheet) => (
        <div className="flex flex-col gap-4">
          {sheet.codex === null ? (
            <Panel>The Codex is still sealed. Keep leveling up, and Kren will open it to you.</Panel>
          ) : (
            <>
              <p className="text-sm text-quiet">Loremancer Kren studies why people keep going. These pages are yours to keep.</p>
              <ul className="flex flex-col gap-3">
                {sheet.codex.map((entry) => (
                  <Card key={entry.level} as="li" className="flex flex-col gap-2">
                    <h2 className="text-xl font-semibold">{entry.title}</h2>
                    <CodexText entry={entry} />
                  </Card>
                ))}
              </ul>
            </>
          )}
          <Link href="/" className={buttonClass("secondary", "md", "text-center")}>
            Back to your character
          </Link>
        </div>
      )}
    </SheetScreen>
  );
}
