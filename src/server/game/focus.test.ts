import { describe, expect, it } from "vitest";
import { chooseFocus, focusResult, morningFocus, type FocusObjective } from "./focus";

const TODAY = "2027-01-05";

describe("choosing the day's focus", () => {
  const choose = (chosen: string[], finished: string[] = [], level = 7) =>
    chooseFocus({ level, chosen, choices: ["run", "read", "guitar", "hike"].filter((q) => !finished.includes(q)), finished });

  it("TC-FOCUS-001: takes up to 3 active quests and refuses a fourth", () => {
    expect(choose(["run", "read", "hike"])).toEqual({ ok: true, questIds: ["run", "read", "hike"] });
    expect(choose(["run", "read", "hike", "guitar"])).toEqual({ ok: false, reason: "FULL" });
    expect(choose(["run", "run", "read", "hike"])).toEqual({ ok: true, questIds: ["run", "read", "hike"] });
  });

  it("keeps the place of a finished one", () => {
    expect(choose(["read", "hike"], ["run"])).toEqual({ ok: true, questIds: ["read", "hike"] });
    expect(choose(["read", "hike", "guitar"], ["run"])).toEqual({ ok: false, reason: "FULL" });
    // Sent from a screen opened before it was finished.
    expect(choose(["run", "read", "hike"], ["run"])).toEqual({ ok: true, questIds: ["read", "hike"] });
  });

  it("refuses a quest that can't be chosen, and lets the focus be cleared", () => {
    expect(choose(["someone-elses"])).toEqual({ ok: false, reason: "NOT_A_CHOICE" });
    expect(choose([])).toEqual({ ok: true, questIds: [] });
  });

  it("TC-FOCUS-002: opens at Level 7", () => {
    expect(choose(["run"], [], 6)).toEqual({ ok: false, reason: "LOCKED" });
  });
});

describe("the morning question", () => {
  const at = (change: Partial<Parameters<typeof morningFocus>[0]>) =>
    morningFocus({ level: 7, today: TODAY, settledOn: "2027-01-04", morning: true, askingAboutYesterday: false, choices: 2, ...change });

  it("TC-FOCUS-002: is asked once a day, from Level 7, with a quest to choose", () => {
    expect(at({})).toBe("ASK");
    expect(at({ settledOn: null })).toBe("ASK");
    expect(at({ settledOn: TODAY })).toBe("NOTHING");
  });

  it("TC-FOCUS-002: isn't asked with no active quests or at Level 6, and not later that day", () => {
    expect(at({ choices: 0 })).toBe("SETTLE");
    expect(at({ level: 6 })).toBe("SETTLE");
  });

  it("waits until 3:00 AM and for the question about yesterday", () => {
    expect(at({ morning: false })).toBe("NOTHING");
    expect(at({ askingAboutYesterday: true, choices: 0 })).toBe("NOTHING");
  });
});

describe("how a focus quest went", () => {
  const standard = (...days: [string, number][]): FocusObjective => ({
    amount: 30,
    sessions: null,
    days: days.map(([gameDate, amount]) => ({ gameDate, amount })),
  });
  const elite = (...days: [string, number][]): FocusObjective => ({ ...standard(...days), amount: 45, sessions: 3 });
  const on = (objective: FocusObjective | FocusObjective[], finishedOn: string | null = null, gameDate = TODAY) =>
    focusResult({ objectives: [objective].flat(), finishedOn, gameDate });

  it("TC-FOCUS-001: finished, moved forward or not started", () => {
    expect(on(standard([TODAY, 30]), TODAY)).toMatchObject({ outcome: "FINISHED", progress: 30, target: 30 });
    expect(on(standard([TODAY, 10]))).toMatchObject({ outcome: "MOVED", progress: 10, target: 30 });
    expect(on(standard())).toMatchObject({ outcome: "NOT_STARTED", progress: 0 });
  });

  it("rests when it has progress and didn't move that day", () => {
    expect(on(standard(["2027-01-04", 15]))).toMatchObject({ outcome: "RESTING", progress: 15, target: 30 });
    expect(on(elite(["2027-01-04", 45]))).toMatchObject({ outcome: "RESTING", progress: 1, target: 3, inSessions: true });
  });

  it("leaves out what a later day did", () => {
    const later = standard([TODAY, 10], ["2027-01-06", 20]);
    expect(on(later, "2027-01-06")).toMatchObject({ outcome: "MOVED", progress: 10 });
    expect(on(later, "2027-01-06", "2027-01-06")).toMatchObject({ outcome: "FINISHED", progress: 30 });
  });

  it("is finished when yesterday's late logs finished it", () => {
    expect(on(standard(["2027-01-04", 30]), "2027-01-04").outcome).toBe("FINISHED");
  });

  it("counts part of an Elite session as moving forward", () => {
    expect(on(elite(["2027-01-04", 45], [TODAY, 20]))).toEqual({
      outcome: "MOVED",
      progress: 1,
      target: 3,
      inSessions: true,
      partOfSession: { objective: 0, amount: 20, of: 45 },
    });
    expect(on(elite([TODAY, 45]))).toMatchObject({ outcome: "MOVED", progress: 1, partOfSession: null });
    // A part from an earlier day is no session, so there's no progress to rest on.
    expect(on(elite(["2027-01-04", 20])).outcome).toBe("NOT_STARTED");
  });

  it("adds up an upgraded Elite quest's sessions, and ignores ones past what it asks for", () => {
    const own = elite(["2027-01-01", 45], ["2027-01-02", 45], ["2027-01-03", 45], [TODAY, 45]);
    const related: FocusObjective = { amount: 10, sessions: 1, days: [] };
    expect(on([own, related])).toMatchObject({ outcome: "RESTING", progress: 3, target: 4 });
    expect(on([own, { ...related, days: [{ gameDate: TODAY, amount: 10 }] }])).toMatchObject({ outcome: "MOVED", progress: 4 });
  });

  it("shows a project's own amount beside related sessions", () => {
    const project: FocusObjective = { amount: 8, sessions: null, days: [{ gameDate: "2027-01-04", amount: 2 }] };
    const related: FocusObjective = { amount: 10, sessions: 1, days: [{ gameDate: TODAY, amount: 10 }] };
    expect(on([project, related])).toMatchObject({ outcome: "MOVED", progress: 2, target: 8, inSessions: false });
  });
});
