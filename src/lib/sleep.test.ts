import { describe, expect, it } from "vitest";
import { SLEEP_RATINGS, sleepCheckInInput } from "./sleep";

describe("sleepCheckInInput", () => {
  const accepts = (body: unknown) => sleepCheckInInput.safeParse(body).success;

  it("takes one of the four ratings, or a skip", () => {
    for (const rating of SLEEP_RATINGS) expect(accepts({ rating })).toBe(true);
    expect(accepts({ skip: true })).toBe(true);
    for (const body of [{}, { rating: "AMAZING" }, { skip: false }, { rating: "GOOD", skip: true }]) expect(accepts(body)).toBe(false);
  });

  it("EX-STREAK-003: refuses a date, an XP amount or a character", () => {
    for (const extra of [{ gameDate: "2026-12-01" }, { masteryXp: 500 }, { characterId: "x" }]) {
      expect(accepts({ rating: "GREAT", ...extra })).toBe(false);
    }
  });
});
