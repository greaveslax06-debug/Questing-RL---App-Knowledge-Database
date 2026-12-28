import { describe, expect, it } from "vitest";
import { upkeepLine } from "./upkeep";

describe("upkeepLine", () => {
  const guitar = { name: "Guitar", label: "Mastery", level: 9 };
  const faded = (bestLevel: number, recovering: boolean) => ({ fadesOn: null, faded: { bestLevel, recovering } });

  it("TC-FADE-001: warns with the date, and what keeps it strong", () => {
    const upkeep = { fadesOn: "2027-01-16", faded: null };
    expect(upkeepLine({ ...guitar, upkeep })).toBe(
      "Starts to fade on Saturday, January 16. Any Guitar log before then keeps it strong.",
    );
    expect(upkeepLine({ ...guitar, upkeep, isSleep: true })).toContain("A night of Decent sleep or better");
  });

  it("names the best level only when it's higher than the one now", () => {
    expect(upkeepLine({ ...guitar, upkeep: faded(10, false) })).toBe(
      "Resting. Your best was Mastery 10, and logs count double until you're back.",
    );
    expect(upkeepLine({ ...guitar, upkeep: faded(9, true) })).toBe(
      "On its way back. Your logs count double until you're back at your best.",
    );
  });
});
