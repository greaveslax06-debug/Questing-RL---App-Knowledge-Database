import { describe, expect, it } from "vitest";
import { firstTimes } from "./firstTime";

function device() {
  const saved = new Map<string, string>();
  return { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v) };
}

describe("TC-LOOK-002: a line is in full the first time only, on each device", () => {
  it("stays in full for the first visit and is short from the second", () => {
    const lines = firstTimes(() => null);
    expect(lines.isFirst("grace", "visit-1")).toBe(true);
    lines.markShown("grace", "visit-1");
    lines.markShown("grace", "visit-1");
    expect(lines.isFirst("grace", "visit-1")).toBe(true);
    expect(lines.isFirst("grace", "visit-2")).toBe(false);
    lines.markShown("grace", "visit-2");
    expect(lines.isFirst("grace", "visit-2")).toBe(false);
  });

  it("remembers after the app is opened again, and each line on its own", () => {
    const phone = device();
    firstTimes(() => phone).markShown("grace", "0");
    const reopened = firstTimes(() => phone);
    expect(reopened.isFirst("grace", "0")).toBe(false);
    expect(reopened.isFirst("end-day", "0")).toBe(true);
    reopened.markShown("grace", "0");
    expect(reopened.isFirst("grace", "0")).toBe(false);
  });

  it("starts again on another device", () => {
    firstTimes(device).markShown("grace", "0");
    expect(firstTimes(device).isFirst("grace", "0")).toBe(true);
  });

  it("still works in a browser that refuses to keep anything", () => {
    const lines = firstTimes(() => {
      throw new Error("blocked");
    });
    expect(lines.isFirst("grace", "visit-1")).toBe(true);
    lines.markShown("grace", "visit-1");
    expect(lines.isFirst("grace", "visit-2")).toBe(false);
  });
});
