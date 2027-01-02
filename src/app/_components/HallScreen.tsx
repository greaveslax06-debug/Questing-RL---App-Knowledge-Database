"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { HallResponse } from "@/lib/types";
import { GuildHall, useHallPictures } from "./GuildHall";
import { ErrorNotice, Loading } from "./ui";

// A visit to the guild hall from the Achievements tab, without the doors (R13.6).

/** Next.js keeps a visited page's state, so the key loads the hall again on each visit. */
export function HallScreen() {
  return <HallVisit key={useRouter().bfcacheId} />;
}

function HallVisit() {
  const [hall, setHall] = useState<HallResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let here = true;
    (async () => {
      try {
        const res = await fetch("/api/hall", { cache: "no-store" });
        if (!res.ok) throw new Error();
        const body = (await res.json()) as HallResponse;
        if (here) setHall(body);
      } catch {
        if (here) setFailed(true);
      }
    })();
    return () => {
      here = false;
    };
  }, []);

  if (failed) return <ErrorNotice>Couldn&apos;t reach the guild hall. Check your connection and try again.</ErrorNotice>;
  return hall ? <Inside {...hall} /> : <Entering />;
}

export const Entering = () => <Loading>Entering the guild hall…</Loading>;

function Inside({ hall, journey }: HallResponse) {
  const router = useRouter();
  const pictures = useHallPictures(hall, { doors: false });
  if (pictures === "no") return <Entering />;
  return <GuildHall hall={hall} journey={journey} arrives="inside" onLeave={() => router.push("/")} leave="Back to Achievements" />;
}
