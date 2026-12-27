import { describe, expect, it } from "vitest";
import { cardChangeInput, createQuestHref, createQuestInput, readCreateQuest, upgradeInput } from "./quests";

describe("Create a quest links", () => {
  const read = (href: string) => readCreateQuest(new URL(href, "http://localhost").searchParams);

  it("reads back the attribute or skill it was made for", () => {
    expect(read(createQuestHref({ kind: "ATTRIBUTE", id: "STR" }, "STANDARD"))).toEqual({ attribute: "STR", kind: "STANDARD" });
    expect(read(createQuestHref({ kind: "SKILL", id: "skill-1" }, "ELITE"))).toEqual({ skillId: "skill-1", kind: "ELITE" });
  });

  it("is for a Standard quest when no kind is named, and refuses an unknown one", () => {
    expect(read("/create-quest?skill=skill-1")).toEqual({ skillId: "skill-1", kind: "STANDARD" });
    expect(read("/create-quest?skill=skill-1&kind=EPIC")).toBeNull();
  });

  it("ignores a link that names nothing, or an attribute that isn't built", () => {
    expect(read("/create-quest")).toBeNull();
    expect(read("/create-quest?attribute=VIT")).toBeNull();
    expect(read("/create-quest?skill=")).toBeNull();
  });
});

describe("what the app may send", () => {
  it("EX-XP-012: takes a card change with no XP in it", () => {
    const change = { position: 0, activityCode: "HOB_TENNIS_M", targetAmount: 60 };
    expect(cardChangeInput.safeParse(change).success).toBe(true);
    expect(cardChangeInput.safeParse({ ...change, targetAmount: undefined }).success).toBe(true);
    expect(cardChangeInput.safeParse({ ...change, xpReward: 25 }).success).toBe(false);
  });

  it("TC-QUEST-031: refuses a change that names a number of sessions", () => {
    expect(cardChangeInput.safeParse({ position: 0, activityCode: "FIT_GYM_L", sessions: 1 }).success).toBe(false);
  });

  it("refuses a target that isn't a real amount", () => {
    for (const targetAmount of [0, -5, Number.NaN, Number.POSITIVE_INFINITY, "60"]) {
      expect(cardChangeInput.safeParse({ position: 0, activityCode: "X", targetAmount }).success).toBe(false);
    }
  });

  it("EX-XP-010: an upgrade's answer is only accept or keep, never a rarity", () => {
    expect(upgradeInput.safeParse({ answer: "ACCEPT" }).success).toBe(true);
    expect(upgradeInput.safeParse({ answer: "ACCEPT", rarity: "EPIC" }).success).toBe(false);
    expect(upgradeInput.safeParse({ answer: "EPIC" }).success).toBe(false);
  });

  it("creates a quest from one attribute or one skill, not both", () => {
    expect(createQuestInput.safeParse({ attribute: "STR", skillId: "s" }).success).toBe(false);
  });
});
