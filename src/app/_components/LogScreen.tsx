"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatGameDate } from "@/lib/format";
import { readTurnIn } from "@/lib/turnIn";
import type { ActivitiesResponse, TodayLogs } from "@/lib/types";
import { Logbook, useLogbook } from "./Logbook";
import { ErrorNotice, Eyebrow, buttonClass } from "./ui";

// The log screen: the logbook, plus a quest's Turn in link.

/** Next.js keeps a visited page's state, so the key starts each new visit fresh (a new Turn in link). */
export function LogScreen() {
  return <LogVisit key={useRouter().bfcacheId} />;
}

function LogVisit() {
  const { catalog, today, setToday, error } = useLogbook();
  if (error) return <ErrorNotice>{error}</ErrorNotice>;
  if (!catalog || !today) return <p className="py-12 text-center opacity-60">Opening your quest journal…</p>;
  return <OpenLogScreen catalog={catalog} today={today} onToday={setToday} />;
}

function OpenLogScreen(props: { catalog: ActivitiesResponse; today: TodayLogs; onToday: (today: TodayLogs) => void }) {
  // A Turn in link (R2.2) only fills in the form. Anything it gets wrong is ignored.
  const [turnIn] = useState(() =>
    readTurnIn(new URLSearchParams(window.location.search), props.catalog.activities),
  );
  // Drop the link so a refresh after logging opens the log screen as usual.
  useEffect(() => {
    if (window.location.search) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <Link href="/" className={buttonClass("quietLink", "md", "text-sm")}>
          ← Character sheet
        </Link>
        <Eyebrow>{formatGameDate(props.today.gameDate)}</Eyebrow>
        <h1 className="text-2xl font-bold">Log an activity</h1>
      </header>
      <Logbook catalog={props.catalog} today={props.today} onToday={props.onToday} turnIn={turnIn} />
    </div>
  );
}
