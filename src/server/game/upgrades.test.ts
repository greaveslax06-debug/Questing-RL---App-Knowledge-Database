import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseActivities } from "../catalog/catalog";
import { parseCsv } from "../catalog/csv";
import type { QuestRarity } from "./config";
import type { EliteActivity } from "./elite";
import { isSealed, questXp, type Rng } from "./quests";
import { INTENSITY_RANK } from "./versions";
import { eliteUpgrade, pickRelatedActivities, rollUpgrade, slotRarityCap, standardUpgrade, type UpgradeRarity } from "./upgrades";

const CATALOG: EliteActivity[] = parseActivities(
  parseCsv(readFileSync(join(process.cwd(), "prisma", "data", "activities.csv"), "utf8")),
).map((a) => ({ ...a, skillId: a.skillName }));

function activity(code: string): EliteActivity {
  const found = CATALOG.find((a) => a.code === code);
  if (!found) throw new Error(`No catalog row ${code}`);
  return found;
}

/** Deterministic random numbers (mulberry32). */
function seededRng(seed: number): Rng {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const RARITIES = ["UNCOMMON", "RARE", "EPIC"] as const;

describe("the upgrade roll", () => {
  it("TC-UPG-001, TC-UPG-002: matches the odds in LEVEL_UNLOCKS over many rolls", () => {
    const table: [number, number, number, number][] = [
      [1, 0, 0, 0], [9, 0, 0, 0], [10, 30, 0, 0], [19, 30, 0, 0], [20, 60, 20, 2], [29, 60, 20, 2], [30, 40, 40, 6],
    ];
    const rolls = 100_000;
    for (const [level, ...odds] of table) {
      const rng = seededRng(level);
      const counts = { UNCOMMON: 0, RARE: 0, EPIC: 0 };
      for (let i = 0; i < rolls; i++) {
        const rarity = rollUpgrade({ level, modified: false, rng });
        if (rarity) counts[rarity]++;
      }
      RARITIES.forEach((rarity, i) => {
        const percent = (counts[rarity] / rolls) * 100;
        if (odds[i] === 0) expect(percent, `${rarity} at ${level}`).toBe(0);
        else expect(Math.abs(percent - odds[i]), `${rarity} at ${level}`).toBeLessThan(0.6);
      });
    }
  });

  it("changes exactly at the odds", () => {
    const at = (roll: number) => rollUpgrade({ level: 20, modified: false, rng: () => roll });
    expect([at(0), at(0.599), at(0.601), at(0.799), at(0.801), at(0.819), at(0.821), at(0.999)]).toEqual([
      "UNCOMMON", "UNCOMMON", "RARE", "RARE", "EPIC", "EPIC", null, null,
    ]);
  });

  it("rolls once, and not at all for a modified quest", () => {
    let rolls = 0;
    const rng = () => {
      rolls++;
      return 0;
    };
    expect(rollUpgrade({ level: 30, modified: false, rng })).toBe("UNCOMMON");
    expect(rolls).toBe(1);
    expect(rollUpgrade({ level: 30, modified: true, rng })).toBeNull();
    expect(rolls).toBe(1);
  });
});

describe("the slot's cap", () => {
  type Ended = Parameters<typeof slotRarityCap>[0][number];
  let minute = 0;
  const ended = (status: Ended["status"], rarity: QuestRarity): Ended => ({ status, rarity, endedAt: new Date(++minute * 60_000) });

  it("TC-UPG-006: a drop or a swap caps the slot at its rarity until a quest there is completed", () => {
    expect(slotRarityCap([])).toBeNull();
    expect(slotRarityCap([ended("DROPPED", "UNCOMMON")])).toBe("UNCOMMON");
    expect(slotRarityCap([ended("SWAPPED", "COMMON")])).toBe("COMMON");
    expect(slotRarityCap([ended("DROPPED", "UNCOMMON"), ended("COMPLETED", "UNCOMMON")])).toBeNull();
    expect(slotRarityCap([ended("COMPLETED", "EPIC"), ended("DROPPED", "RARE")])).toBe("RARE");
  });

  it("only goes down from drop to drop, whatever order they're given in", () => {
    const drops = [ended("DROPPED", "RARE"), ended("DROPPED", "COMMON"), ended("DROPPED", "UNCOMMON")];
    expect(slotRarityCap(drops)).toBe("COMMON");
    expect(slotRarityCap([...drops].reverse())).toBe("COMMON");
  });

  it("isn't set or lifted by a quest that ran out of time", () => {
    expect(slotRarityCap([ended("EXPIRED", "COMMON")])).toBeNull();
    expect(slotRarityCap([ended("DROPPED", "UNCOMMON"), ended("EXPIRED", "COMMON")])).toBe("UNCOMMON");
  });
});

describe("Standard upgrades", () => {
  const upgrade = (code: string, rarity: UpgradeRarity, overrides: Partial<Parameters<typeof standardUpgrade>[0]> = {}) => {
    const result = standardUpgrade({
      quest: { activity: activity(code), targetAmount: activity(code).defaultAmount },
      rarity,
      cap: null,
      exerciseLimitation: null,
      catalog: CATALOG,
      ...overrides,
    });
    return result && [result.rarity, result.activity.code, result.targetAmount];
  };

  it("makes a short walk brisk, long, then twice as long", () => {
    expect(RARITIES.map((r) => upgrade("FIT_WALK_L", r))).toEqual([
      ["UNCOMMON", "FIT_WALK_M", 30],
      ["RARE", "FIT_WALK_H", 60],
      ["EPIC", "FIT_WALK_H", 120],
    ]);
  });

  it("TC-UPG-009: never makes a heavier card lighter", () => {
    const { defaultAmount } = activity("HOB_TENNIS_H");
    expect(RARITIES.map((r) => upgrade("HOB_TENNIS_H", r))).toEqual([
      ["UNCOMMON", "HOB_TENNIS_H", defaultAmount],
      ["RARE", "HOB_TENNIS_H", defaultAmount],
      ["EPIC", "HOB_TENNIS_H", defaultAmount * 2],
    ]);
    expect(upgrade("HOB_TENNIS_M", "UNCOMMON")).toEqual(["UNCOMMON", "HOB_TENNIS_M", 60]);
    for (const a of CATALOG.filter((a) => a.active && a.activityGroup !== "HLT_SLEEP")) {
      for (const rarity of RARITIES) {
        const result = standardUpgrade({
          quest: { activity: a, targetAmount: a.defaultAmount },
          rarity,
          cap: null,
          exerciseLimitation: null,
          catalog: CATALOG,
        });
        expect(result?.rarity, a.code).toBe(rarity);
        expect(INTENSITY_RANK[result!.activity.intensity], a.code).toBeGreaterThanOrEqual(INTENSITY_RANK[a.intensity]);
      }
    }
  });

  it("TC-UPG-005: offers a Rare or Epic gym quest as Uncommon to a player with an exercise limitation", () => {
    const limited = { exerciseLimitation: "YES" } as const;
    expect(upgrade("FIT_GYM_L", "RARE", limited)).toEqual(["UNCOMMON", "FIT_GYM_M", 45]);
    expect(upgrade("FIT_GYM_L", "EPIC", limited)).toEqual(["UNCOMMON", "FIT_GYM_M", 45]);
    expect(upgrade("FIT_GYM_L", "RARE", { exerciseLimitation: "NO" })?.[0]).toBe("RARE");
    expect(upgrade("EDU_STUDY_L", "EPIC", limited)?.[0]).toBe("EPIC");
    // Picked before the answer changed: everything about it is sealed now.
    expect(upgrade("FIT_GYM_H", "UNCOMMON", limited)).toBeNull();
  });

  it("TC-UPG-006: steps a roll down to the slot's cap, and offers nothing at Common", () => {
    expect(upgrade("FIT_WALK_L", "RARE", { cap: "UNCOMMON" })).toEqual(["UNCOMMON", "FIT_WALK_M", 30]);
    expect(upgrade("FIT_WALK_L", "UNCOMMON", { cap: "RARE" })?.[0]).toBe("UNCOMMON");
    expect(upgrade("FIT_WALK_L", "EPIC", { cap: "COMMON" })).toBeNull();
  });
});

describe("related activities", () => {
  const pick = (code: string, rarity: UpgradeRarity, seed: number, chosen: string[] = []) =>
    pickRelatedActivities({ activity: activity(code), rarity, catalog: CATALOG, chosen: new Set(chosen), rng: seededRng(seed) });

  it("picks 1 for Uncommon and 2 for Rare and Epic, at random from the activity's list", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 100; seed++) {
      expect(pick("FIT_GYM_L", "UNCOMMON", seed)).toHaveLength(1);
      for (const rarity of ["RARE", "EPIC"] as const) {
        const picked = pick("FIT_GYM_L", rarity, seed);
        expect(new Set(picked).size).toBe(2);
        picked.forEach((group) => seen.add(group));
      }
    }
    expect([...seen].sort()).toEqual(["FIT_CORE", "FIT_STRETCH", "FIT_WALK"]);
  });

  it("fills in with activities that wait to be chosen only when there aren't enough others", () => {
    // Camping lists hiking and birdwatching, which anyone can be dealt, and fishing, which waits.
    const firstPicks = new Set<string>();
    for (let seed = 1; seed <= 100; seed++) {
      expect(pick("HOB_CAMP_M", "RARE", seed).sort()).toEqual(["FIT_HIKE", "HOB_BIRD"]);
      firstPicks.add(pick("HOB_CAMP_M", "UNCOMMON", seed, ["HOB_FISHING"])[0]);
      // Paddling lists fishing and birdwatching.
      expect(pick("HOB_PADDLE_M", "RARE", seed)).toEqual(["HOB_BIRD", "HOB_FISHING"]);
    }
    expect(firstPicks).toContain("HOB_FISHING");
  });
});

describe("Elite upgrades", () => {
  const upgrade = (code: string, rarity: UpgradeRarity, related: string[], overrides: Partial<Parameters<typeof eliteUpgrade>[0]> = {}) => {
    const result = eliteUpgrade({
      activity: activity(code),
      related,
      rarity,
      cap: null,
      exerciseLimitation: null,
      catalog: CATALOG,
      ...overrides,
    });
    return (
      result && {
        rarity: result.rarity,
        asks: result.objectives.map((o) => [o.activity.code, o.amount, o.target.kind === "SESSIONS" ? o.target.sessions : "project"]),
      }
    );
  };
  const related = ["FIT_CORE", "FIT_STRETCH"];

  it("adds one session of each related activity's Light version", () => {
    const gym = ["FIT_GYM_L", 30, 3];
    const core = ["FIT_CORE_L", 10, 1];
    expect(upgrade("FIT_GYM_L", "UNCOMMON", related)).toEqual({ rarity: "UNCOMMON", asks: [gym, core] });
    expect(upgrade("FIT_GYM_L", "RARE", related)).toEqual({ rarity: "RARE", asks: [gym, core, ["FIT_STRETCH_L", 5, 1]] });
  });

  it("TC-UPG-008: Epic asks for 3 gym sessions of 45 minutes and the related Moderate versions, for 3 times the XP", () => {
    expect(upgrade("FIT_GYM_L", "EPIC", related)).toEqual({
      rarity: "EPIC",
      asks: [
        ["FIT_GYM_M", 45, 3],
        ["FIT_CORE_M", activity("FIT_CORE_M").defaultAmount, 1],
        ["FIT_STRETCH_M", activity("FIT_STRETCH_M").defaultAmount, 1],
      ],
    });
    expect(questXp({ type: "ELITE", baseXp: 100, rarity: "EPIC", poolMultiplier: 0.1 })).toBe(300);
  });

  it("keeps a Heavy project Heavy at Epic, with the same amount", () => {
    expect(upgrade("HOB_PAINT_H", "EPIC", ["HOB_DRAW", "HOB_PHOTO"])?.asks).toEqual([
      ["HOB_PAINT_H", 120, "project"],
      ["HOB_DRAW_M", activity("HOB_DRAW_M").defaultAmount, 1],
      ["HOB_PHOTO_M", activity("HOB_PHOTO_M").defaultAmount, 1],
    ]);
  });

  it("TC-UPG-005: offers an Epic Tennis quest as Rare to a player with an exercise limitation", () => {
    const limited = { exerciseLimitation: "YES" } as const;
    const tennis = upgrade("HOB_TENNIS_M", "EPIC", ["FIT_MOBILITY", "FIT_RUN"], limited);
    expect(tennis).toEqual({
      rarity: "RARE",
      asks: [["HOB_TENNIS_M", 60, 2], ["FIT_MOBILITY_L", 5, 1], ["FIT_RUN_L", 15, 1]],
    });
    // Three Moderate versions hold nothing Heavy, so Epic stands.
    expect(upgrade("FIT_GYM_L", "EPIC", related, limited)?.rarity).toBe("EPIC");
  });

  it("steps down to the slot's cap, keeping the related activity it showed first", () => {
    expect(upgrade("FIT_GYM_L", "EPIC", related, { cap: "UNCOMMON" })).toEqual(upgrade("FIT_GYM_L", "UNCOMMON", related));
    expect(upgrade("FIT_GYM_L", "EPIC", related, { cap: "COMMON" })).toBeNull();
  });

  it("can upgrade every Elite activity to every rarity, never needing a sealed version for a limited player", () => {
    for (const a of CATALOG.filter((a) => a.active && a.eliteTarget !== null)) {
      const picked = pickRelatedActivities({ activity: a, rarity: "EPIC", catalog: CATALOG, chosen: new Set(), rng: seededRng(1) });
      const params = { activity: a, related: picked, cap: null, catalog: CATALOG };
      for (const rarity of RARITIES) {
        const full = eliteUpgrade({ ...params, rarity, exerciseLimitation: null });
        expect(full?.rarity, a.code).toBe(rarity);
        expect(full?.objectives, a.code).toHaveLength(rarity === "UNCOMMON" ? 2 : 3);
        const limited = eliteUpgrade({ ...params, rarity, exerciseLimitation: "YES" });
        expect(limited === null, a.code).toBe(isSealed(a, "YES"));
        expect(limited?.objectives.some((o) => isSealed(o.activity, "YES")) ?? false, a.code).toBe(false);
      }
    }
  });
});

describe("what a rarity pays", () => {
  it("multiplies the card's XP by 1, 1.5, 2 and 3, rounded once with everything else", () => {
    const pay = (rarity: QuestRarity, baseXp: number, poolMultiplier = 1, effect = 1) =>
      questXp({ type: "STANDARD", rarity, baseXp, poolMultiplier, effect });
    expect((["COMMON", "UNCOMMON", "RARE", "EPIC"] as const).map((r) => pay(r, 18))).toEqual([18, 27, 36, 54]);
    expect(pay("UNCOMMON", 10)).toBe(15); // TC-UPG-009
    expect(pay("UNCOMMON", 15)).toBe(23); // 22.5
    expect(pay("UNCOMMON", 15, 0.5, 1.1)).toBe(12); // 12.375; rounding at each step would give 13
  });
});
