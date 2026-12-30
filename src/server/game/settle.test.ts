import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseActivities } from "../catalog/catalog";
import { parseCsv } from "../catalog/csv";
import type { DayPools } from "./attributes";
import { eliteEndsOn, eliteObjective, type EliteActivity } from "./elite";
import { shiftGameDate } from "./gameDay";
import type { ProgressLog } from "./quests";
import { settleEditedQuests, settleQuests, type EliteQuestInput, type StandardQuestInput } from "./settle";

// Elite quests, and both kinds together. How Standard quests settle is in quests.test.ts.

const CATALOG: EliteActivity[] = parseActivities(
  parseCsv(readFileSync(join(process.cwd(), "prisma", "data", "activities.csv"), "utf8")),
).map((a) => ({ ...a, skillId: a.skillName }));
const activity = (code: string) => CATALOG.find((a) => a.code === code)!;

const PICKED_ON = "2026-12-25"; // A Friday.
const PICKED_AT = new Date("2026-12-25T23:00:00Z");

function elite(code: string, overrides: Partial<EliteQuestInput> = {}): EliteQuestInput {
  return {
    id: "q-elite",
    kind: "ELITE",
    slotIndex: 0,
    pickedAt: PICKED_AT,
    pickedOn: PICKED_ON,
    endsOn: eliteEndsOn(PICKED_ON),
    xpReward: 100,
    rarity: "COMMON",
    objectives: [{ id: "o-elite", ...eliteObjective(activity(code)) }],
    ...overrides,
  };
}

const walk: StandardQuestInput = {
  id: "q-walk",
  kind: "STANDARD",
  slotIndex: 0,
  pickedAt: PICKED_AT,
  pickedOn: PICKED_ON,
  xpReward: 20,
  rarity: "COMMON",
  objective: { id: "o-walk", activity: activity("FIT_WALK_L"), targetAmount: 15 },
};

let nextId = 0;
/** A log done `day` days after the pick, a few minutes after the one before it. */
function log(code: string, amount: number, day: number, overrides: Partial<ProgressLog> = {}): ProgressLog {
  nextId += 1;
  return {
    id: `log-${nextId}`,
    doneAt: new Date(PICKED_AT.getTime() + day * 24 * 60 * 60_000 + nextId * 60_000),
    gameDate: shiftGameDate(PICKED_ON, day),
    missedDayEntry: false,
    amount,
    activity: activity(code),
    ...overrides,
  };
}

/** A day whose Physical pool is full: 90 minutes of gym with an optimal load of 1. */
const FULL_DAY: DayPools = {
  logs: [{ id: "other", attribute: "STR", load: 3 }],
  optimal: { PHYSICAL: 1, MENTAL: 1, RECOVERY: null },
};

const settle = (quests: Parameters<typeof settleQuests>[0]["quests"], logs: ProgressLog[], effect = 1) =>
  settleQuests({ quests, logs, poolsOn: () => FULL_DAY, effectFor: () => effect });

describe("settleQuests with Elite quests", () => {
  it("TC-QUEST-033, TC-QUEST-029: the third session completes it, pays in full and starts the wait", () => {
    const logs = [log("FIT_GYM_L", 30, 0), log("FIT_GYM_L", 30, 1), log("FIT_GYM_L", 30, 3)]; // The last on Monday.
    expect(settle([elite("FIT_GYM_L")], logs.slice(0, 2)).completed).toEqual([]);
    expect(settle([elite("FIT_GYM_L")], logs).completed).toEqual([
      {
        questId: "q-elite",
        kind: "ELITE",
        slotIndex: 0,
        xpPaid: 100,
        poolMultiplier: 1,
        effect: 1,
        finishedBy: logs[2].id,
        finishedOn: "2026-12-28",
        nextCardsOn: "2026-12-31",
        reducedPool: null,
      },
    ]);
    expect(settle([elite("FIT_GYM_L")], logs, 1.1).totalXp).toBe(110);
  });

  it("TC-UPG-003, TC-UPG-008: multiplies the XP by the quest's rarity, before diminishing returns and buffs", () => {
    const sessions = [log("FIT_GYM_L", 30, 0), log("FIT_GYM_L", 30, 1), log("FIT_GYM_L", 30, 2)];
    expect(settle([elite("FIT_GYM_L", { rarity: "EPIC" })], sessions).totalXp).toBe(300);
    expect(settle([elite("FIT_GYM_L", { rarity: "RARE" })], sessions, 1.1).totalXp).toBe(220);

    const walked = [log("FIT_WALK_L", 15, 0)];
    const rare = settle([{ ...walk, rarity: "RARE" }], walked).completed[0];
    expect(rare.xpPaid).toBe(2 * settle([walk], walked).completed[0].xpPaid);
    // Still said to be reduced, though it pays more than the card's 20.
    expect(settle([{ ...walk, xpReward: 25, rarity: "EPIC" }], walked).completed[0].reducedPool).toBe("PHYSICAL");
    const rested = settleQuests({ quests: [{ ...walk, rarity: "UNCOMMON" }], logs: walked, poolsOn: () => ({ ...FULL_DAY, logs: [] }) });
    expect(rested.completed).toMatchObject([{ xpPaid: 30, reducedPool: null }]);
  });

  it("settles both kinds from the same log, and only the Standard one is reduced", () => {
    const quests = [elite("FIT_HIKE_H"), walk];
    const result = settle(quests, [log("FIT_WALK_L", 15, 0), log("FIT_HIKE_H", 240, 1)]);
    expect(result.completed.map((q) => [q.questId, q.xpPaid, q.nextCardsOn, q.reducedPool])).toEqual([
      ["q-walk", expect.any(Number), null, "PHYSICAL"],
      ["q-elite", 100, "2026-12-29", null],
    ]);
    expect(result.completed[0].xpPaid).toBeLessThan(20);
  });

  it("is finished by the log done last, even when a late-night log fills in the day before", () => {
    const first = log("FIT_GYM_L", 30, 0);
    const saturday = log("FIT_GYM_L", 20, 1);
    const sunday = log("FIT_GYM_L", 30, 2, { doneAt: new Date("2026-12-27T05:20:00Z") }); // 12:20 AM in New York.
    const late = log("FIT_GYM_L", 10, 1, { doneAt: new Date("2026-12-27T06:00:00Z") }); // 1:00 AM, for Saturday.
    expect(settle([elite("FIT_GYM_L")], [first, saturday, sunday]).completed).toEqual([]);
    expect(settle([elite("FIT_GYM_L")], [first, saturday, sunday, late]).completed).toMatchObject([
      { finishedBy: late.id, finishedOn: "2026-12-26", nextCardsOn: "2026-12-29" },
    ]);
  });

  it("completes only when every objective is done, and saves progress for each", () => {
    const quest = elite("FIT_GYM_L", {
      objectives: [
        { id: "a", ...eliteObjective(activity("FIT_GYM_L")), target: { kind: "SESSIONS", sessions: 1 } },
        { id: "b", ...eliteObjective(activity("FIT_STRETCH_L")), target: { kind: "SESSIONS", sessions: 1 } },
      ],
    });
    const gym = log("FIT_GYM_L", 30, 1);
    const stretch = log("FIT_STRETCH_L", 30, 2);
    const partly = settle([quest], [gym]);
    expect(partly.completed).toEqual([]);
    expect(partly.progress.map((p) => [p.objectiveId, p.progress, p.lastProgressOn])).toEqual([
      ["a", 1, "2026-12-26"],
      ["b", 0, "2026-12-26"],
    ]);
    expect(settle([quest], [gym, stretch]).completed).toMatchObject([{ finishedBy: stretch.id }]);
  });

  it("leaves out logs after its last day and missed-day entries", () => {
    const logs = [log("FIT_HIKE_H", 240, 8), log("FIT_HIKE_H", 240, 2, { missedDayEntry: true })];
    expect(settle([elite("FIT_HIKE_H")], logs)).toMatchObject({ completed: [], progress: [{ progress: 0 }] });
  });
});

describe("settleEditedQuests with Elite quests", () => {
  const edited = (logs: ProgressLog[], finishedBy: string | null, activeSlots: { kind: "STANDARD" | "ELITE"; slotIndex: number }[] = [], timeUp = false) =>
    settleEditedQuests({ quests: [{ ...elite("FIT_GYM_L"), finishedBy }], logs, activeSlots, timeChanged: false, isTimeUp: () => timeUp });

  it("TC-QUEST-028: a session left short undoes it, and a Standard quest in the same place doesn't take its slot", () => {
    const logs = [log("FIT_GYM_L", 30, 0), log("FIT_GYM_L", 30, 1), log("FIT_GYM_L", 10, 7)];
    const result = edited(logs, logs[2].id, [{ kind: "STANDARD", slotIndex: 0 }]);
    expect(result.undone).toEqual([{ questId: "q-elite", outcome: "RETURNS" }]);
    expect(result.progress[0].progress).toBe(2);
    expect(edited(logs, logs[2].id, [{ kind: "ELITE", slotIndex: 0 }]).undone[0].outcome).toBe("SLOT_TAKEN");
  });

  it("ends an undone quest whose time is up instead of returning it", () => {
    const logs = [log("FIT_GYM_L", 30, 0), log("FIT_GYM_L", 30, 1)];
    expect(edited(logs, null, [], true).undone).toEqual([{ questId: "q-elite", outcome: "TIME_UP" }]);
  });

  it("keeps the log that finished it while its day is a session, and the wait follows it", () => {
    const logs = [log("FIT_GYM_L", 30, 0), log("FIT_GYM_L", 30, 1), log("FIT_GYM_L", 45, 3), log("FIT_GYM_L", 30, 4)];
    expect(edited(logs, logs[2].id).stillComplete).toEqual([
      { questId: "q-elite", finishedBy: logs[2].id, nextCardsOn: "2026-12-31" },
    ]);
    const short = logs.map((l, i) => (i === 2 ? { ...l, amount: 10 } : l));
    expect(edited(short, logs[2].id).stillComplete).toEqual([
      { questId: "q-elite", finishedBy: logs[3].id, nextCardsOn: "2027-01-01" },
    ]);
  });
});
