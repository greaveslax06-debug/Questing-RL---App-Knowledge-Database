"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { firstTimes, type FirstTimeLine } from "@/lib/firstTime";

const onThisDevice = firstTimes(() => (typeof window === "undefined" ? null : window.localStorage));

/**
 * Whether to show a line in full: this is the first visit that shows it on this device. Call it
 * only where the line is on the screen, because calling it is what marks it as shown.
 */
export function useFirstTime(line: FirstTimeLine): boolean {
  const visit = useRouter().bfcacheId;
  useEffect(() => onThisDevice.markShown(line, visit), [line, visit]);
  return onThisDevice.isFirst(line, visit);
}
