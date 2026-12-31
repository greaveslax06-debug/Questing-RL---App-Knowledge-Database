"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { formatGameDate } from "@/lib/format";
import { readLogDay, readTurnIn } from "@/lib/turnIn";
import type { ActivitiesResponse, TodayLogs } from "@/lib/types";
import { Logbook, useLogbook } from "./Logbook";
import { ErrorNotice, Eyebrow } from "./ui";

// The log screen: the logbook, plus a quest's Turn in link.

/** Next.js keeps a visited page's state, so the key starts each new visit fresh (a new Turn in link). */
export function LogScreen() {
  return <LogVisit key={useRouter().bfcacheId} />;
}

function LogVisit() {
  const { catalog, setCatalog, today, setToday, error } = useLogbook();
  if (error) return <ErrorNotice>{error}</ErrorNotice>;
  if (!catalog || !today) return <p className="py-12 text-center text-quiet">Opening your quest journal…</p>;
  return <OpenLogScreen catalog={catalog} onCatalog={setCatalog} today={today} onToday={setToday} />;
}

function OpenLogScreen(props: {
  catalog: ActivitiesResponse;
  onCatalog: (catalog: ActivitiesResponse) => void;
  today: TodayLogs;
  onToday: (today: TodayLogs) => void;
}) {
  // A Turn in link (R2.2) only fills in the form. Anything it gets wrong is ignored.
  const [turnIn] = useState(() =>
    readTurnIn(new URLSearchParams(window.location.search), props.catalog.activities),
  );
  // It names the day at the top too, until the player picks another day or today.
  const [forDay, setForDay] = useState(() => readLogDay(new URLSearchParams(window.location.search), props.today.otherDays));
  // Drop the link so a refresh after logging opens the log screen as usual.
  useEffect(() => {
    if (window.location.search) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <Eyebrow>{formatGameDate(forDay ? forDay.gameDate : props.today.gameDate)}</Eyebrow>
        <h1 className="text-4xl font-bold">Log activity</h1>
      </header>
      <Logbook
        catalog={props.catalog}
        onCatalog={props.onCatalog}
        today={props.today}
        onToday={props.onToday}
        turnIn={turnIn}
        forDay={forDay}
        onForDay={setForDay}
      />
    </div>
  );
}
