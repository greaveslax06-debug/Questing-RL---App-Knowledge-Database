"use client";

import { useEffect, useEffectEvent, useState } from "react";
import type { HallResponse, JourneyView } from "@/lib/types";
import { GuildHall, prefersStill } from "./GuildHall";
import { Entering } from "./HallScreen";

// The journey of a day that ended by itself (R13.7): it plays once, at the next visit, and ends in the guild
// hall. From there the player goes on to the morning's doors. Without it, such as with no connection, the
// doors come straight away.

export function MorningJourney({ onBegin, onEnd }: { onBegin: () => void; onEnd: () => void }) {
  const [loaded, setLoaded] = useState<(HallResponse & { journey: JourneyView }) | null>(null);
  const arrived = useEffectEvent((body: HallResponse | null) => {
    if (!body?.journey) return onEnd();
    onBegin();
    setLoaded({ hall: body.hall, journey: body.journey });
  });

  useEffect(() => {
    let here = true;
    (async () => {
      const body = await fetch("/api/hall", { cache: "no-store" })
        .then((res) => (res.ok ? (res.json() as Promise<HallResponse>) : null))
        .catch(() => null);
      if (here) arrived(body);
    })();
    return () => {
      here = false;
    };
  }, []);

  if (!loaded) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-background">
        <Entering />
      </div>
    );
  }
  return (
    <GuildHall
      hall={loaded.hall}
      journey={loaded.journey}
      arrives={prefersStill() ? "inside" : "journey"}
      onLeave={onEnd}
      leave="To the new day"
    />
  );
}
