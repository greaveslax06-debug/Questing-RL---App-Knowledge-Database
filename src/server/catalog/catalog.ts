// Turns the catalog CSV exports into validated seed records.
// Pure functions: no database or file access, so they can be unit tested.
// Columns: docs/ACTIVITY_CATALOG.md (Catalog Spreadsheet) and CLAUDE.md (Catalog data).

import { z } from "zod";
import { EFFECTS, ELITE_QUESTS, type EffectCode, type EffectDefinition } from "../game/config";
import type { EffectRule } from "../game/effects";
import type { EliteTarget } from "../game/elite";
import type { CsvRow } from "./csv";

const CATEGORIES = ["FITNESS", "HEALTH", "CAREER", "EDUCATION", "HOBBIES"] as const;
const INTENSITIES = ["LIGHT", "MODERATE", "HEAVY"] as const;
const UNITS = ["MINUTES", "HOURS", "SESSIONS", "COUNT", "REPS", "PAGES", "CUPS"] as const;
const QUEST_KINDS = ["STANDARD", "ELITE"] as const;
const VERSIONS_DIFFER_BY = ["AMOUNT", "KIND"] as const;
const RANDOM_POOLS = ["EVERYONE", "CHOSEN"] as const;
const ATTRIBUTES = ["STR", "END", "DEX", "KNO", "FOC", "CHA", "VIT"] as const;

export type Category = (typeof CATEGORIES)[number];

const text = z.string().trim().min(1);
const sheetBoolean = z
  .string()
  .trim()
  .toUpperCase()
  .pipe(z.enum(["TRUE", "FALSE"]))
  .transform((v) => v === "TRUE");
// Number("two") is NaN, which z.number() rejects.
const positiveNumber = z.string().trim().min(1).transform(Number).pipe(z.number().positive());
const wholeNumber = z.string().trim().min(1).transform(Number).pipe(z.number().int().nonnegative());

/** "STANDARD, ELITE" -> ["STANDARD", "ELITE"]; "" -> [] (never a quest). */
const questKinds = z
  .string()
  .transform((v) =>
    v
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0),
  )
  .pipe(z.array(z.enum(QUEST_KINDS)));

/** "gym; lifting; weights" -> ["gym", "lifting", "weights"] */
const semicolonList = z.string().transform((v) =>
  v
    .split(";")
    .map((s) => s.trim())
    .filter((s) => s.length > 0),
);

/**
 * "1 session" and "1 project", or a number of sessions such as "3 sessions". A session is a
 * day, so there can't be more of them than days on the timer. "" -> null.
 */
const eliteTarget = z
  .string()
  .trim()
  .transform((v, ctx): EliteTarget | null => {
    if (v === "") return null;
    if (v === "1 project") return { kind: "PROJECT" };
    const sessions = v === "1 session" ? 1 : Number(/^(\d+) sessions$/.exec(v)?.[1]);
    if ((v === "1 session" || sessions >= 2) && sessions <= ELITE_QUESTS.timerDays) return { kind: "SESSIONS", sessions };
    ctx.addIssue({
      code: "custom",
      message: `"${v}" isn't "1 session", "1 project" or 2 to ${ELITE_QUESTS.timerDays} sessions, such as "3 sessions"`,
    });
    return z.NEVER;
  });

/** An empty note means the activity has no real physical risk to mention. */
const optionalText = z.string().trim().transform((v) => (v === "" ? null : v));

const effectRuleSchema = z
  .array(
    z
      .strictObject({
        buff: text.optional(),
        debuff: text.optional(),
        min: z.number().positive().optional(),
        dailyMin: z.number().positive().optional(),
      })
      .refine((r) => (r.buff === undefined) !== (r.debuff === undefined), "name one buff or one debuff")
      .refine((r) => r.min === undefined || r.dailyMin === undefined, "use min or dailyMin, not both"),
  )
  .transform((rules, ctx): EffectRule[] =>
    rules.flatMap((rule) => {
      const kind = rule.buff === undefined ? "DEBUFF" : "BUFF";
      const name = rule.buff ?? rule.debuff;
      // Well Rested comes only from the check-in and Overtrained only from strain.
      const found = (Object.entries(EFFECTS) as [EffectCode, EffectDefinition][]).find(
        ([, e]) => e.name === name && e.kind === kind && e.earnedBy === "ACTIVITY",
      );
      if (!found) {
        ctx.addIssue({ code: "custom", message: `no ${kind.toLowerCase()} called "${name}" that an activity can earn` });
        return [];
      }
      return [{ effect: found[0], min: rule.min ?? null, dailyMin: rule.dailyMin ?? null }];
    }),
  );

/** '[{"buff": "Hydrated", "dailyMin": 6}]' -> what logging it can earn (docs/BUFFS_DEBUFFS.md); "" -> []. */
const effectRules = z
  .string()
  .trim()
  .transform((v, ctx): unknown => {
    if (v === "") return [];
    try {
      return JSON.parse(v);
    } catch {
      ctx.addIssue({ code: "custom", message: "isn't valid JSON" });
      return z.NEVER;
    }
  })
  .pipe(effectRuleSchema);

const activityRowSchema = z
  .object({
    code: text,
    activity_group: text,
    name: text,
    intensity: z.enum(INTENSITIES),
    category: z.enum(CATEGORIES),
    specialization: text,
    primary_skill: text,
    unit: z.enum(UNITS),
    default_amount: positiveNumber,
    max_amount_per_log: positiveNumber,
    aliases: semicolonList,
    character_xp: wholeNumber,
    skill_xp: wholeNumber,
    intensity_score: wholeNumber.pipe(z.number().min(1).max(10)),
    attribute: z.enum(ATTRIBUTES),
    attribute_points: wholeNumber.pipe(z.number().min(1)),
    quest_types: questKinds,
    elite_target: eliteTarget,
    related_activities: semicolonList,
    versions_differ_by: z.enum(VERSIONS_DIFFER_BY),
    random_pool: z.enum(RANDOM_POOLS),
    safety_note: optionalText,
    default_quick_pick: sheetBoolean,
    active: sheetBoolean,
    effect_rule: effectRules,
  })
  .refine((r) => r.default_amount <= r.max_amount_per_log, {
    message: "default_amount is above max_amount_per_log",
  })
  .superRefine((r, ctx) => {
    if (!r.active || !r.quest_types.includes("ELITE")) return;
    if (r.elite_target === null) {
      ctx.addIssue({ code: "custom", path: ["elite_target"], message: "an Elite activity needs one" });
    }
    const related = new Set(r.related_activities.filter((group) => group !== r.activity_group));
    if (related.size < ELITE_QUESTS.minRelatedActivities) {
      ctx.addIssue({
        code: "custom",
        path: ["related_activities"],
        message: `an Elite activity needs at least ${ELITE_QUESTS.minRelatedActivities} different ones, besides itself`,
      });
    }
  });

export type ActivitySeed = {
  code: string;
  activityGroup: string;
  name: string;
  intensity: (typeof INTENSITIES)[number];
  category: Category;
  specialization: string;
  skillName: string;
  unit: (typeof UNITS)[number];
  defaultAmount: number;
  maxAmountPerLog: number;
  aliases: string[];
  characterXp: number;
  skillXp: number;
  intensityScore: number;
  attribute: (typeof ATTRIBUTES)[number];
  attributePoints: number;
  questKinds: (typeof QUEST_KINDS)[number][];
  /** What it asks for as an Elite quest. Null when it can't be one, or is retired. */
  eliteTarget: EliteTarget | null;
  /** The activity groups an Elite upgrade can add. */
  relatedActivities: string[];
  versionsDifferBy: (typeof VERSIONS_DIFFER_BY)[number];
  randomPool: (typeof RANDOM_POOLS)[number];
  safetyNote: string | null;
  defaultQuickPick: boolean;
  active: boolean;
  /** The buffs and debuffs logging it can earn. None for a retired activity. */
  effectRules: EffectRule[];
};

export type SkillSeed = {
  name: string;
  category: Category;
  specialization: string;
  /** Other specializations some of this skill's activities use, if any. */
  otherSpecializations: string[];
};

export type MentorLineSeed = {
  id: string;
  category: Category;
  speaker: string;
  line: string;
  status: string;
};

function describeIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.join(".") || "row"}: ${issue.message}`)
    .join("; ");
}

/** Validates every activity row. Throws one error listing every bad row. */
export function parseActivities(rows: CsvRow[]): ActivitySeed[] {
  const errors: string[] = [];
  const activities: ActivitySeed[] = [];
  const seenCodes = new Set<string>();

  rows.forEach((row, index) => {
    // A retired activity can't be logged, so its effects aren't read (Sleep's old rows name
    // Sleep Deprived, which no longer exists). It can't be a quest either, so neither is its
    // Elite target.
    const retired = row.active?.trim().toUpperCase() === "FALSE";
    const result = activityRowSchema.safeParse(
      retired ? { ...row, effect_rule: "", elite_target: "", related_activities: "" } : row,
    );
    const label = `activities.csv row ${index + 2} (${row.code ?? "no code"})`;
    if (!result.success) {
      errors.push(`${label}: ${describeIssues(result.error)}`);
      return;
    }
    const r = result.data;
    if (seenCodes.has(r.code)) {
      errors.push(`${label}: duplicate code`);
      return;
    }
    seenCodes.add(r.code);
    activities.push({
      code: r.code,
      activityGroup: r.activity_group,
      name: r.name,
      intensity: r.intensity,
      category: r.category,
      specialization: r.specialization,
      skillName: r.primary_skill,
      unit: r.unit,
      defaultAmount: r.default_amount,
      maxAmountPerLog: r.max_amount_per_log,
      aliases: r.aliases,
      characterXp: r.character_xp,
      skillXp: r.skill_xp,
      intensityScore: r.intensity_score,
      attribute: r.attribute,
      attributePoints: r.attribute_points,
      questKinds: r.quest_types,
      eliteTarget: r.elite_target,
      relatedActivities: r.related_activities,
      versionsDifferBy: r.versions_differ_by,
      randomPool: r.random_pool,
      safetyNote: r.safety_note,
      defaultQuickPick: r.default_quick_pick,
      active: r.active,
      effectRules: r.effect_rule,
    });
  });

  // A retired activity can't be logged, so an upgrade can't ask for it.
  const activeGroups = new Set(activities.filter((a) => a.active).map((a) => a.activityGroup));
  for (const a of activities) {
    const missing = a.relatedActivities.filter((group) => !activeGroups.has(group));
    if (missing.length > 0) {
      errors.push(`activities.csv (${a.code}): related_activities: no active activity called ${missing.join(", ")}`);
    }
  }

  if (errors.length > 0) {
    throw new Error(`Activity catalog has ${errors.length} bad row(s):\n${errors.join("\n")}`);
  }
  return activities;
}

/**
 * One skill per distinct primary_skill. A skill must sit in one category.
 * Its specialization is the one most of its activities use; ties go to the
 * one that appears first in the catalog (decided 2026-12-01).
 */
export function deriveSkills(activities: ActivitySeed[]): SkillSeed[] {
  const bySkill = new Map<string, ActivitySeed[]>();
  for (const activity of activities) {
    const list = bySkill.get(activity.skillName) ?? [];
    list.push(activity);
    bySkill.set(activity.skillName, list);
  }

  const errors: string[] = [];
  const skills: SkillSeed[] = [];

  for (const [name, list] of bySkill) {
    const categories = [...new Set(list.map((a) => a.category))];
    if (categories.length > 1) {
      errors.push(`Skill "${name}" is in more than one category: ${categories.join(", ")}`);
      continue;
    }

    const counts = new Map<string, number>(); // Map keeps first-appearance order
    for (const a of list) {
      counts.set(a.specialization, (counts.get(a.specialization) ?? 0) + 1);
    }
    let specialization = "";
    let best = 0;
    for (const [spec, count] of counts) {
      if (count > best) {
        specialization = spec;
        best = count;
      }
    }

    skills.push({
      name,
      category: categories[0],
      specialization,
      otherSpecializations: [...counts.keys()].filter((s) => s !== specialization),
    });
  }

  if (errors.length > 0) {
    throw new Error(errors.join("\n"));
  }
  return skills;
}

const mentorLineRowSchema = z.object({
  line_id: text,
  category: z.enum(CATEGORIES),
  speaker: text,
  line: text,
  // FINAL lines are dealt on new cards; PLACEHOLDER lines are kept for cards already dealt.
  status: z.enum(["FINAL", "PLACEHOLDER"]),
});

export function parseMentorLines(rows: CsvRow[]): MentorLineSeed[] {
  const errors: string[] = [];
  const lines: MentorLineSeed[] = [];
  const seenIds = new Set<string>();

  rows.forEach((row, index) => {
    const result = mentorLineRowSchema.safeParse(row);
    const label = `mentor_lines.csv row ${index + 2} (${row.line_id ?? "no id"})`;
    if (!result.success) {
      errors.push(`${label}: ${describeIssues(result.error)}`);
      return;
    }
    const r = result.data;
    if (seenIds.has(r.line_id)) {
      errors.push(`${label}: duplicate line_id`);
      return;
    }
    seenIds.add(r.line_id);
    lines.push({
      id: r.line_id,
      category: r.category,
      speaker: r.speaker,
      line: r.line,
      status: r.status,
    });
  });

  if (errors.length > 0) {
    throw new Error(`Mentor lines have ${errors.length} bad row(s):\n${errors.join("\n")}`);
  }
  return lines;
}
