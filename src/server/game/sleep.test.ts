import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseActivities } from "@/server/catalog/catalog";
import { parseCsv } from "@/server/catalog/csv";
import { SLEEP_CHECK_IN, SLEEP_RATINGS } from "./config";
import { changeTimeZone } from "./gameDay";
import { checkInMasteryXp, isCheckInOpen, ratingAt } from "./sleep";

const NY = { timeZone: "America/New_York", floorDate: "2026-12-01" };
const at = (iso: string) => new Date(iso);

describe("when the check-in is open", () => {
  it("TC-SLEEP-002: opens at 3:00 AM and closes at midnight", () => {
    const open = (iso: string) => isCheckInOpen(at(iso), NY);
    expect(open("2026-12-08T04:59:00Z")).toBe(true); // 11:59 PM on December 7
    expect(open("2026-12-08T05:00:00Z")).toBe(false); // midnight
    expect(open("2026-12-08T06:00:00Z")).toBe(false); // 1:00 AM
    expect(open("2026-12-08T07:59:00Z")).toBe(false);
    expect(open("2026-12-08T08:00:00Z")).toBe(true); // 3:00 AM
  });

  it("opens at 3:00 AM on the first day too, and when the clocks change", () => {
    expect(isCheckInOpen(at("2026-12-01T06:00:00Z"), NY)).toBe(false);
    expect(isCheckInOpen(at("2026-12-01T08:00:00Z"), NY)).toBe(true);
    // The clocks jump from 2:00 to 3:00 AM on March 14, 2027.
    expect(isCheckInOpen(at("2027-03-14T06:59:00Z"), NY)).toBe(false);
    expect(isCheckInOpen(at("2027-03-14T07:00:00Z"), NY)).toBe(true);
  });

  it("waits for the player's date to come round after a move west", () => {
    // 1:00 AM on December 8 in New York is 10:00 PM on December 7 in Los Angeles.
    const { clock, gameDate } = changeTimeZone(at("2026-12-08T06:00:00Z"), NY, "America/Los_Angeles");
    expect(gameDate).toBe("2026-12-08");
    expect(isCheckInOpen(at("2026-12-08T06:30:00Z"), clock)).toBe(false);
    expect(isCheckInOpen(at("2026-12-08T11:00:00Z"), clock)).toBe(true); // 3:00 AM there
  });
});

describe("what a rating gives", () => {
  it("TC-SLEEP-001: pays 0, 5, 10 or 20 Sleep mastery XP", () => {
    expect(SLEEP_RATINGS.map(checkInMasteryXp)).toEqual([0, 5, 10, 20]);
  });

  it("trains a skill the catalog has", () => {
    const catalog = parseActivities(parseCsv(readFileSync(join(process.cwd(), "prisma", "data", "activities.csv"), "utf8")));
    expect(catalog.some((a) => a.skillName === SLEEP_CHECK_IN.skillName)).toBe(true);
  });

  it("TC-SLEEP-003: counts a changed rating from then on only", () => {
    const changes = [
      { rating: "GREAT", ratedAt: at("2026-12-08T13:00:00Z") },
      { rating: "DECENT", ratedAt: at("2026-12-08T15:00:00Z") },
    ] as const;
    expect(ratingAt(changes, at("2026-12-08T12:59:00Z"))).toBeNull();
    expect(ratingAt(changes, at("2026-12-08T13:00:00Z"))).toBe("GREAT");
    expect(ratingAt(changes, at("2026-12-08T14:59:00Z"))).toBe("GREAT");
    expect(ratingAt(changes, at("2026-12-08T15:00:00Z"))).toBe("DECENT");
    expect(ratingAt([], at("2026-12-08T15:00:00Z"))).toBeNull();
  });
});
