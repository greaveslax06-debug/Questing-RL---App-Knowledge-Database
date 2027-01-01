// Every tunable number used by the game rules lives here (CLAUDE.md, rule 8).
// Each value names the doc it comes from.

import { FIRE_STAGES, type FireStage } from "@/lib/streaks";
import { SLEEP_SKILL, SLEEP_RATINGS, type SleepRating } from "@/lib/sleep";

/** docs/XP_TABLES.md, Character Levels. */
export const CHARACTER_LEVELS = {
  maxLevel: 30,
  level2Xp: 50,
  // From Level 3: base + coefficient × (level − 2)^exponent, rounded to the nearest roundTo.
  curveBase: 100,
  curveCoefficient: 17.81,
  curveExponent: 1.5,
  roundTo: 5,
} as const;

/** docs/XP_TABLES.md, Skill Levels. */
export const SKILL_LEVELS = {
  maxLevel: 50,
  // From Level 2: level2Xp × growth^(level − 2), rounded half up.
  level2Xp: 15,
  growth: 1.1,
} as const;

/** docs/LEVEL_UNLOCKS.md and docs/QUEST_SYSTEM.md, Quest Slots. */
export const SLOTS = {
  standardQuestBase: 1,
  standardQuestEveryLevels: 3,
  /** Each of these levels opens one Elite quest slot. */
  eliteQuestFromLevels: [5, 20],
  skillBase: 5,
  skillEveryLevels: 4,
  skillMax: 12,
} as const;

/** docs/LEVEL_UNLOCKS.md, Skill slots (decided 12/28/2026). */
export const SKILL_SWAPS = {
  /** A slot can be swapped again this many game days after its last swap. */
  everyDays: 14,
  /** Suggestions count logs from this many days ago on. */
  suggestFromDays: 90,
  maxSuggestions: 3,
} as const;

/** docs/ATTRIBUTES.md, Decay and Recovery; docs/LEVEL_UNLOCKS.md, Skill Upkeep (decided 12/28/2026). */
export const SKILL_UPKEEP = {
  fromLevel: 13,
  /** Full game days without practice before the first loss, and between the ones after it. */
  graceDays: 14,
  everyDays: 7,
  /** Taken off what's left each time. Knowledge, the attribute, fades more slowly. */
  lossPercent: 2,
  knowledgeLossPercent: 1,
  /** Nothing drops below this much of its best. */
  floorPercent: 75,
  /** What a log earns counts this many times until the skill or attribute is back at its best. */
  recoveryRate: 2,
  /** The warning shows this many days before the first loss. */
  warnDays: 3,
} as const;

/** One entry of Loremancer Kren's Codex, which stays open from its level on. */
export type CodexEntry = {
  level: number;
  /** The one that opens the Codex itself. */
  first: boolean;
  title: string;
  text: string;
  source: string;
};

/** docs/LEVEL_UNLOCKS.md, Loremancer Kren's Codex. Approved as written, one a level: don't reword them here. */
export const CODEX_ENTRIES: readonly CodexEntry[] = [
  {
    level: 5,
    first: true,
    title: "Why habits take their time",
    text: "Scholars in London followed 96 people, each building one new habit. It typically took about 66 days to feel automatic, but for some it was 18 and for others about 254. If yours still takes effort, you aren't behind. You're on the road.",
    source: "Lally and colleagues, 2010",
  },
  {
    level: 6,
    first: false,
    title: "Why you choose your quests",
    text: "Motivation lasts longer when three needs are met: choosing for yourself, feeling capable and feeling connected to others. That's why you pick your cards, change them, and drop what doesn't fit.",
    source: "Ryan and Deci, 2000",
  },
  {
    level: 7,
    first: false,
    title: "If this, then that",
    text: "In 94 tests, people who planned the moment to act did better at reaching their goals. Try it with today's focus: if it's 7 o'clock, then I stretch.",
    source: "Gollwitzer and Sheeran, 2006",
  },
  {
    level: 8,
    first: false,
    title: "Why we write it down",
    text: "Across 138 studies, people who were asked to track their progress were more likely to reach their goals, and it helped more when they recorded it. Your logbook is that record.",
    source: "Harkin and colleagues, 2016",
  },
  {
    level: 9,
    first: false,
    title: "One missed day",
    text: "In that study of 96 people and their habits, missing one day made no real difference. Ilyra grants her Grace for the same reason. What counts is that you came back.",
    source: "Lally and colleagues, 2010",
  },
  {
    level: 10,
    first: false,
    title: "The pull of a nearly full bar",
    text: "Customers at a cafe bought coffee more often as their free cup drew near. We push harder when the end is in sight, so your quests keep it close.",
    source: "Kivetz and colleagues, 2006",
  },
  {
    level: 11,
    first: false,
    title: "Why rest counts",
    text: "Training only works when hard effort is matched with recovery. Push without rest for too long and you get worse, not better. That's why a full day pays less, and why your body has a say.",
    source: "Meeusen and colleagues, 2013",
  },
  {
    level: 12,
    first: false,
    title: "Little and often",
    text: "A review of 317 experiments looked at how study is spread out. Learning split over several days tends to last longer than the same hours crammed into one. Return often, even briefly.",
    source: "Cepeda and colleagues, 2006",
  },
];

/** docs/LEVEL_UNLOCKS.md, Daily Focus (decided 12/28/2026). */
export const DAILY_FOCUS = {
  fromLevel: 7,
  /** Quests in one day's focus, the finished ones included. */
  maxQuests: 3,
} as const;

/** docs/LEVEL_UNLOCKS.md, Identity Titles (decided 12/28/2026). */
export const TITLE_RULES = {
  /** The levels that bring a title's three tiers. */
  tierLevels: [10, 20, 30],
  /** A title follows the mastery XP of logs from this many days ago on. */
  fromDays: 90,
} as const;

/**
 * Each specialization's titles at Levels 10, 20 and 30, from the Titles tab of the catalog
 * spreadsheet. The names are the catalog's (a test compares them).
 */
export const TITLES: Readonly<Record<string, readonly [string, string, string]>> = {
  // Fitness
  "Strength Training": ["Lifter", "Ironworker", "Ironclad"],
  Cardio: ["Pathfinder", "Long-Strider", "Tireless Strider"],
  "Mobility & Flexibility": ["Mover", "Flowing Mover", "Master of Motion"],
  "Outdoor Training": ["Trekker", "Trailblazer", "Wayfarer"],
  // Health
  "Rest & Recovery": ["Rest Keeper", "Night Warden", "Keeper of Rest"],
  Nutrition: ["Provisioner", "Steward of the Table", "Master Provisioner"],
  Hydration: ["Waterbearer", "Wellkeeper", "Spring Warden"],
  Mindfulness: ["Meditant", "Stillwater", "Sage of Stillness"],
  // Career
  Productivity: ["Planner", "Strategist", "Grand Strategist"],
  Leadership: ["Squad Leader", "Captain", "Commander"],
  Communication: ["Speaker", "Envoy", "Ambassador"],
  "Technical Craft": ["Tinkerer", "Artificer", "Master Artificer"],
  "Career Growth": ["Journeyman", "Guild Adept", "Guildmaster"],
  // Education
  Reading: ["Reader", "Bookwyrm", "Loremaster"],
  Writing: ["Scribe", "Chronicler", "Master Scribe"],
  STEM: ["Apprentice Arcanist", "Arcanist", "Archmage"],
  "Study & Research": ["Seeker", "Scholar", "Master Scholar"],
  Languages: ["Linguist", "Interpreter", "Polyglot"],
  // Hobbies
  Music: ["Musician", "Bard", "Virtuoso"],
  "Art & Crafts": ["Artisan", "Craftsman", "Master Artisan"],
  Outdoors: ["Explorer", "Ranger", "Warden of the Wild"],
  Sports: ["Competitor", "Athlete", "Champion"],
  Games: ["Gamer", "Tactician", "Grandmaster"],
};

/** What a character is called at each major level (docs/LEVEL_UNLOCKS.md). The level-up screen shows it. */
export const LEVEL_TIERS: readonly { level: number; name: string }[] = [
  { level: 10, name: "Adventurer" },
  { level: 20, name: "Veteran" },
  { level: 30, name: "Legend" },
];

/** docs/LEVEL_UNLOCKS.md, Level Recaps (decided 12/28/2026). */
export const RECAP_RULES = {
  /** Each of these levels brings a recap of everything since the one before. */
  levels: [10, 20],
  topSkills: 3,
} as const;

/** docs/CHARACTER_CREATION.md, screens 2 to 4. */
export const INTAKE = {
  /** Players must be 18 or older, or turn 18 this year: only the birth year is asked. */
  minimumAge: 18,
  /** Input limits, not game rules: anything past them is a slip. */
  maximumAge: 120,
  minimumWeightKg: 20,
  maximumWeightKg: 500,
  maxInterests: 3,
} as const;

/** docs/DAYS_AND_TIME_ZONES.md, The Game Day. */
export const GAME_DAY = {
  /**
   * The late-night window runs from local midnight to this many minutes after it
   * (3:00 AM). A date closes when its window ends.
   */
  lateNightWindowMinutes: 3 * 60,
} as const;

/** docs/LOGOUT_RITUAL.md, Logging for Another Day (decided 12/29/2026). */
export const ANOTHER_DAY = {
  /** How many days before today can be logged to. */
  daysBefore: 3,
  /** How long a log added to an earlier day can be changed after it was saved. */
  changeableMinutes: 2 * 60,
} as const;

/** docs/ACTIVITY_CATALOG.md, Proposed Reward Values. */
export const LOGGING = {
  /**
   * Logs per activity per game day that give XP. Counted across all versions of the
   * activity (its activity_group), decided 2026-12-02.
   */
  rewardedLogsPerActivityPerDay: 2,
  /** Character XP from logs per game day. */
  dailyCharacterXpCap: 15,
  /** Recorded by the morning sleep check-in, never through the activity log. */
  notLoggableGroups: ["HLT_SLEEP"],
  /**
   * Quick picks on the log screen. Not set by the docs (ACTIVITY_CATALOG says "most
   * recent and most used"); 8 is a placeholder until decided.
   */
  quickPickCount: 8,
  /** What This morning and This afternoon fill in on the log form, in minutes after midnight. */
  morningMinutes: 9 * 60,
  afternoonMinutes: 15 * 60,
} as const;

/** docs/ACTIVITY_CATALOG.md, Your Own Activities (R12.2). */
export const OWN_ACTIVITIES = {
  /** How many a player can have at a time. */
  max: 10,
  /** How much less a harder copy needs, and how much more an easier one. */
  amountChangePercent: 25,
  /** A copy's minutes round to the nearest 5. */
  minutesStep: 5,
  /** For one that's like nothing in the catalog. The XP is what every activity pays (a test checks it). */
  standard: {
    maxAmountPerLog: 240,
    versions: [
      { intensity: "LIGHT", minutes: 15, characterXp: 2, skillXp: 5, attributePoints: 1 },
      { intensity: "MODERATE", minutes: 30, characterXp: 3, skillXp: 10, attributePoints: 2 },
      { intensity: "HEAVY", minutes: 60, characterXp: 5, skillXp: 20, attributePoints: 3 },
    ],
  },
} as const;

/**
 * The attributes, by their catalog code (docs/ATTRIBUTES.md). Vitality (VIT) is on hold:
 * its activities earn no attribute points, but still belong to the Recovery pool.
 */
export const BUILT_ATTRIBUTES = ["STR", "END", "DEX", "KNO", "FOC", "CHA"] as const;
export type BuiltAttribute = (typeof BUILT_ATTRIBUTES)[number];
export type Attribute = BuiltAttribute | "VIT";

/** Each attribute's name, and what builds it, in short (docs/ATTRIBUTES.md, The Seven Attributes). */
export const ATTRIBUTE_INFO: Readonly<Record<BuiltAttribute, { name: string; builtBy: string }>> = {
  STR: { name: "Strength", builtBy: "strength training, bodyweight work and climbing" },
  END: { name: "Endurance", builtBy: "cardio, hiking, swimming and gardening" },
  DEX: { name: "Dexterity", builtBy: "instruments, sports, crafts, drawing and cooking" },
  KNO: { name: "Knowledge", builtBy: "study, reading, courses and technical work" },
  FOC: { name: "Focus", builtBy: "deep work, meditation, planning and journaling" },
  CHA: { name: "Charisma", builtBy: "meetings, presenting, mentoring and conversations" },
};

/** How many game dates, today included, each attribute's line on the character sheet looks back over. */
export const ATTRIBUTE_RECENT_DAYS = 30;

/** The guild hall (docs/IMPLEMENTATION_SPEC.md, R13.6; docs/ATTRIBUTES.md, How Attributes Are Shown). */
export const GUILD_HALL = {
  /** The newest achievements on the mantel and the shelves. */
  trophies: 7,
  /** An orb counts the days its attribute was trained in this many, the last one included. */
  orbDays: 14,
  /** Days trained from which an orb is at step 1, 2 and so on. */
  orbStepsFrom: [0, 1, 2, 3, 4, 5, 7],
  /** With every orb at this step or higher, the hearth burns white-gold. */
  balancedFromStep: 4,
} as const;

/** docs/ATTRIBUTES.md: Daily Credit, Attribute Levels and Personal Adjustments. */
export const ATTRIBUTE_RULES = {
  maxLevel: 20,
  /** Optimal load for a day, by attribute level. */
  optimalLoads: [
    { fromLevel: 1, load: 1 },
    { fromLevel: 5, load: 2 },
    { fromLevel: 10, load: 3 },
    { fromLevel: 15, load: 4 },
  ],
  /** Going from level L to L + 1 costs (perLevel × L + base) × the optimal load at level L. */
  levelCost: { perLevel: 2, base: 1 },
  /** Share of each part of the day's load credited, by load ÷ optimal load. Nothing past the last. */
  creditBands: [
    { upTo: 1, share: 1 },
    { upTo: 2, share: 0.5 },
    { upTo: 3, share: 0.25 },
    { upTo: Infinity, share: 0 },
  ],
  /** The Well-Paced bonus: a share of the optimal load, for a day between these ratios. */
  wellPaced: { from: 1, to: 1.5, bonus: 0.2 },
  /** The intake answer that sets an attribute's starting optimal load, and what it sets. */
  startingLoadAnswers: { STR: "strengthFrequency", END: "cardioFrequency" },
  startingLoads: { RARELY: 1, ONE_TO_TWO: 2, THREE_PLUS: 3 },
  /** Recovery slows with age: the optimal load is multiplied by this when measuring a day. */
  ageAdjusted: ["STR", "END", "DEX"],
  ageMultipliers: [
    { fromAge: 0, multiplier: 1 },
    { fromAge: 35, multiplier: 0.9 },
    { fromAge: 50, multiplier: 0.8 },
    { fromAge: 65, multiplier: 0.7 },
  ],
} as const;

/** docs/ATTRIBUTES.md, Load Pools: the attributes that tire the same body or mind. */
export const LOAD_POOLS = {
  PHYSICAL: { attributes: ["STR", "END", "DEX"], fills: true },
  MENTAL: { attributes: ["KNO", "FOC", "CHA"], fills: true },
  /** Never full, so it's never reduced and never left out of quest offers. */
  RECOVERY: { attributes: ["VIT"], fills: false },
} as const satisfies Record<string, { attributes: readonly Attribute[]; fills: boolean }>;
export type LoadPool = keyof typeof LOAD_POOLS;

/** docs/QUEST_SYSTEM.md, Diminishing Returns: what XP is multiplied by, by pool fill. */
export const DIMINISHING_RETURNS = {
  bands: [
    { upTo: 1, share: 1 },
    { upTo: 2, share: 0.5 },
    { upTo: 3, share: 0.25 },
    { upTo: Infinity, share: 0.1 },
  ],
  /** The room check: no Standard cards are dealt for a pool at this fill or more. */
  fullAt: 1,
} as const;

/** The morning check-in's answers (docs/SLEEP_SYSTEM.md, Morning Sleep Check-In). */
export { SLEEP_RATINGS, type SleepRating };

/** docs/SLEEP_SYSTEM.md, What Sleep Gives. The buff's strength is in EFFECTS. */
export const SLEEP_CHECK_IN = {
  /** The skill it trains, by its name in the catalog. */
  skillName: SLEEP_SKILL,
  masteryXp: { ROUGH: 0, DECENT: 5, GOOD: 10, GREAT: 20 } satisfies Record<SleepRating, number>,
} as const;

/** docs/BUFFS_DEBUFFS.md, How Buffs and Debuffs Work. */
export const EFFECT_RULES = {
  /** Nothing is earned below this level. */
  fromLevel: 2,
  /** All active buffs together add at most this many percent. Debuffs come off after it. */
  maxBuffPercent: 25,
} as const;

/**
 * What an effect changes: character and mastery XP from quests and logs (EVERYTHING), or
 * only the mastery XP of some categories' skills or of the skills named.
 */
export type EffectScope =
  | { everything: true }
  | { categories: readonly AchievementCategory[] }
  | { skills: readonly string[] };

export type EffectDefinition = {
  /** The name the catalog's effect_rule column uses, and the player sees. */
  name: string;
  kind: "BUFF" | "DEBUFF";
  /** What it adds (a buff) or takes off (a debuff), in percent. Well Rested's follows the rating. */
  percent: number | Readonly<Record<SleepRating, number>>;
  scope: EffectScope;
  /** How long it lasts: to the end of its game day, hours by the clock, or all of the next day. */
  lasts: "REST_OF_DAY" | "NEXT_DAY" | { hours: number };
  /** For a debuff: what the day before held, said gently. It never shames the player. */
  note?: string;
  /** What earns it: the catalog's effect_rule, the sleep check-in, or a day's strain. */
  earnedBy: "ACTIVITY" | "SLEEP" | "STRAIN";
};

/** docs/BUFFS_DEBUFFS.md, The Effects. */
export const EFFECTS = {
  WELL_RESTED: {
    name: "Well Rested",
    kind: "BUFF",
    percent: { ROUGH: 0, DECENT: 5, GOOD: 10, GREAT: 15 },
    scope: { everything: true },
    lasts: "REST_OF_DAY",
    earnedBy: "SLEEP",
  },
  HYDRATED: { name: "Hydrated", kind: "BUFF", percent: 10, scope: { categories: ["HEALTH"] }, lasts: "REST_OF_DAY", earnedBy: "ACTIVITY" },
  NOURISHED: { name: "Nourished", kind: "BUFF", percent: 10, scope: { categories: ["FITNESS"] }, lasts: "REST_OF_DAY", earnedBy: "ACTIVITY" },
  ENERGIZED: { name: "Energized", kind: "BUFF", percent: 10, scope: { categories: ["FITNESS"] }, lasts: { hours: 4 }, earnedBy: "ACTIVITY" },
  FRESH_AIR: { name: "Fresh Air", kind: "BUFF", percent: 5, scope: { everything: true }, lasts: { hours: 4 }, earnedBy: "ACTIVITY" },
  FOCUSED_MIND: {
    name: "Focused Mind",
    kind: "BUFF",
    percent: 10,
    scope: { categories: ["EDUCATION", "CAREER"] },
    lasts: { hours: 4 },
    earnedBy: "ACTIVITY",
  },
  CENTERED: { name: "Centered", kind: "BUFF", percent: 5, scope: { everything: true }, lasts: { hours: 4 }, earnedBy: "ACTIVITY" },
  IN_THE_ZONE: { name: "In the Zone", kind: "BUFF", percent: 10, scope: { categories: ["CAREER"] }, lasts: "REST_OF_DAY", earnedBy: "ACTIVITY" },
  SCHOLARS_MOMENTUM: {
    name: "Scholar's Momentum",
    kind: "BUFF",
    percent: 10,
    scope: { categories: ["EDUCATION"] },
    lasts: "REST_OF_DAY",
    earnedBy: "ACTIVITY",
  },
  INSPIRED: { name: "Inspired", kind: "BUFF", percent: 10, scope: { categories: ["HOBBIES"] }, lasts: "REST_OF_DAY", earnedBy: "ACTIVITY" },
  CONNECTED: {
    name: "Connected",
    kind: "BUFF",
    percent: 10,
    scope: { skills: ["Leadership", "Communication", "Career Development"] },
    lasts: "REST_OF_DAY",
    earnedBy: "ACTIVITY",
  },
  BURNOUT_WARNING: {
    name: "Burnout Warning",
    kind: "DEBUFF",
    percent: 10,
    scope: { categories: ["CAREER"] },
    lasts: "NEXT_DAY",
    note: "The day before held a great deal of deep work. A lighter day lets the flame burn steady again.",
    earnedBy: "ACTIVITY",
  },
  OVERTRAINED: {
    name: "Overtrained",
    kind: "DEBUFF",
    percent: 10,
    scope: { categories: ["FITNESS"] },
    lasts: "NEXT_DAY",
    note: "The day before asked a lot of your body. Rest is part of the training too.",
    earnedBy: "STRAIN",
  },
} as const satisfies Record<string, EffectDefinition>;
export type EffectCode = keyof typeof EFFECTS;

/** docs/ATTRIBUTES.md, Overtraining and Intensity Scores. */
export const OVERTRAINING = {
  /** The attributes a day's strain is measured for. */
  attributes: ["STR", "END", "DEX"],
  /** Strain is a log's load × its intensity_score ÷ this: a score of 5 counts at face value. */
  faceValueScore: 5,
  /** Overtrained starts at this many times the day's optimal load. */
  strainLimit: 3,
  /** How much less a strained attribute's credited points are worth the next day, in percent. */
  creditCutPercent: 25,
} as const satisfies { attributes: readonly BuiltAttribute[]; [rule: string]: unknown };
export type StrainAttribute = (typeof OVERTRAINING.attributes)[number];

/** docs/QUEST_SYSTEM.md, Choosing a Quest and Rewards; docs/XP_TABLES.md, Quest XP. */
export const STANDARD_QUESTS = {
  /** Rerolls each open slot has per game day, to use on any of its cards. */
  rerollsPerSlotPerDay: 3,
  xpMin: 10,
  xpMax: 25,
  /** What a modified quest or a card from a skill pays instead of a rolled reward. */
  flatXp: 10,
  /** From this level, cards can be modified and quests created from an attribute or a skill. */
  modifyFromLevel: 2,
  /**
   * Sleep and naps are never dealt as quests. Activities that support sleep, such as the
   * wind-down routine, can be (docs/ACTIVITY_CATALOG.md, Sleep; decided 12/15/2026).
   */
  neverQuestGroups: ["HLT_SLEEP", "HLT_NAP"],
  /** The Turn in amount is rounded up to this many decimals, so turning it in always completes. */
  turnInDecimals: 2,
  /**
   * New cards take their flavor line only from mentor lines with this status (R2.5).
   * PLACEHOLDER lines stay in the database for cards already dealt.
   */
  dealtMentorLineStatus: "FINAL",
} as const;

/** docs/LEVEL_UNLOCKS.md: how many cards an offer deals, Standard and Elite, by character level. */
export const CARDS_PER_OFFER = [
  { fromLevel: 1, cards: 3 },
  { fromLevel: 11, cards: 4 },
] as const;

/** docs/QUEST_SYSTEM.md, Elite quests, Running a Quest and Rewards (decided 12/25/2026). */
export const ELITE_QUESTS = {
  xpMin: 50,
  xpMax: 150,
  /** What a modified Elite quest or an Elite card from a skill pays instead of a rolled reward. */
  flatXp: 50,
  /** The day of the pick doesn't count: picked on a Friday, it runs until the next Friday closes. */
  timerDays: 7,
  /** Game days from a completed Elite quest to its slot's next cards: Monday to Thursday. */
  waitDays: 3,
  /** Every Elite activity lists at least this many related activities, enough for any upgrade. */
  minRelatedActivities: 2,
} as const;

/** Common to Epic. */
export const QUEST_RARITIES = ["COMMON", "UNCOMMON", "RARE", "EPIC"] as const;
export type QuestRarity = (typeof QUEST_RARITIES)[number];

type RarityRules = {
  /** What it multiplies the quest's character XP by. */
  xpMultiplier: number;
  /** A Standard quest's version (a heavier card stays as heavy), and what its target is multiplied by. */
  standard: { version: "LIGHT" | "MODERATE" | "HEAVY"; targetMultiplier: number };
  /** Related activities an Elite quest adds, and whether every objective is one version heavier. */
  elite: { relatedActivities: number; heavier: boolean };
  /** A Standard quest that hasn't moved for this many game days asks "Still on your path?". */
  staleAfterDays: number;
};

/** docs/QUEST_SYSTEM.md, Upgrades and Stale quests. */
export const RARITY_RULES: Readonly<Record<QuestRarity, RarityRules>> = {
  COMMON: {
    xpMultiplier: 1,
    standard: { version: "LIGHT", targetMultiplier: 1 },
    elite: { relatedActivities: 0, heavier: false },
    staleAfterDays: 3,
  },
  UNCOMMON: {
    xpMultiplier: 1.5,
    standard: { version: "MODERATE", targetMultiplier: 1 },
    elite: { relatedActivities: 1, heavier: false },
    staleAfterDays: 3,
  },
  RARE: {
    xpMultiplier: 2,
    standard: { version: "HEAVY", targetMultiplier: 1 },
    elite: { relatedActivities: 2, heavier: false },
    staleAfterDays: 7,
  },
  EPIC: {
    xpMultiplier: 3,
    standard: { version: "HEAVY", targetMultiplier: 2 },
    elite: { relatedActivities: 2, heavier: true },
    staleAfterDays: 7,
  },
};

/** docs/LEVEL_UNLOCKS.md, Upgrade odds, in percent. The rest of the time there's no offer. */
export const UPGRADE_ODDS = [
  { fromLevel: 1, UNCOMMON: 0, RARE: 0, EPIC: 0 },
  { fromLevel: 10, UNCOMMON: 30, RARE: 0, EPIC: 0 },
  { fromLevel: 20, UNCOMMON: 60, RARE: 20, EPIC: 2 },
  { fromLevel: 30, UNCOMMON: 40, RARE: 40, EPIC: 6 },
] as const;

/**
 * docs/QUEST_SYSTEM.md, Sealed cards: the versions a player with an exercise limitation can't
 * pick. A Heavy version is sealed when any one of the lists names it.
 */
export const SEALED_CARDS = {
  intensity: "HEAVY",
  categories: ["FITNESS"],
  specializations: ["Sports"],
  attributes: ["STR", "END"],
} as const;

/**
 * docs/STREAK_SYSTEM.md, Ilyra's Grace. Marks needed for the next Grace, by Grace held:
 * the first takes `firstRequirement`, and each step adds `stepIncrease` more than the
 * step before (3, 6, 12, 21, 33, 48, 66, 87, 111…, decided 12/04/2026). No cap.
 */
export const ILYRAS_GRACE = {
  firstRequirement: 3,
  stepIncrease: 3,
} as const;

/** docs/STREAK_SYSTEM.md, Display: the main streak's lengths the fire grows at, after the small flame. */
export const STREAK_FIRE = { stages: FIRE_STAGES } as const;
export type { FireStage };

/**
 * docs/STREAK_SYSTEM.md, Streaks in the MVP: a game day with at least one log. The
 * messages are placeholders from docs/IMPLEMENTATION_SPEC.md (R2.4) until final text is
 * written; "{count}" is filled in on the server.
 */
export const MAIN_STREAK = {
  code: "MAIN",
  name: "Main streak",
  condition: "A game day with at least one logged activity.",
  period: "DAY",
  target: 1,
  activeMessage: "You've shown up {count} days running.",
  brokenMessage: "Your streak ended at {count} days. Today is a fresh start.",
} as const;

/** docs/STREAK_SYSTEM.md, Streaks in the MVP; docs/SLEEP_SYSTEM.md. Counted from the first check-in. */
export const WELL_RESTED_STREAK = {
  code: "WELL_RESTED",
  name: "Well Rested!",
  condition: "A morning check-in of Decent or better.",
  period: "DAY",
  target: 1,
  activeMessage: "Well Rested! You have been getting good sleep every night.",
  brokenMessage: "Your Well Rested streak ended at {count} nights. Tonight is a fresh start.",
} as const;

/** docs/STREAK_SYSTEM.md, Weekly Streaks. Hidden until the first week that earns a mark. */
export const FORGED_WEEKLY_STREAK = {
  code: "FORGED_WEEKLY",
  name: "Forged Weekly!",
  condition: "A week, Monday to Sunday, with 3 or more active days.",
  period: "WEEK",
  target: 3,
  activeMessage: "Forged Weekly! {count} weeks of 3 active days.",
  brokenMessage: "Your Forged Weekly streak ended at {count} weeks. This week is a fresh start.",
} as const;

/**
 * docs/STREAK_SYSTEM.md, Weekly Streaks (R12.1): the activities that make an active day, by category,
 * specialization or activity group, and the minutes they have to add up to. One counted another
 * way needs its smallest version's amount instead.
 */
export const ACTIVE_DAY = {
  minutes: 5,
  categories: ["FITNESS"],
  specializations: ["Sports"],
  activityGroups: ["HOB_CAMP", "HOB_GARDEN", "HOB_PADDLE"],
  /** For a player's own activity with standard amounts, which has no activity to go by. */
  ownSkills: ["Camping", "Gardening", "Paddling"],
} as const;

/** Every streak, in the order they're shown. */
export const STREAKS = [MAIN_STREAK, WELL_RESTED_STREAK, FORGED_WEEKLY_STREAK] as const;
export type StreakCode = (typeof STREAKS)[number]["code"];

/** What each streak counts, for the player. */
export const STREAK_UNITS = { MAIN: "day", WELL_RESTED: "night", FORGED_WEEKLY: "week" } as const satisfies Record<StreakCode, string>;

/**
 * What an achievement counts (docs/ACHIEVEMENT_SYSTEM.md, Data Needed):
 * - CHARACTER_LEVEL: the character level reaches `target`.
 * - STREAK: the main streak count reaches `target` days.
 * - STREAK_COMEBACK: after a streak ends, a new streak reaches `target` days.
 * - QUESTS_COMPLETED: `target` quests completed, of any type.
 * - BOTH_QUEST_PATHS: a quest completed as it was dealt, and one the player modified (`target` is 2).
 * - CATEGORY_FIRST_QUEST: the first quest completed in `category` (`target` is 1).
 * - CATEGORY_MASTERY: a skill in `category` reaches mastery `target`.
 */
export const ACHIEVEMENT_KINDS = [
  "CHARACTER_LEVEL",
  "STREAK",
  "STREAK_COMEBACK",
  "QUESTS_COMPLETED",
  "BOTH_QUEST_PATHS",
  "CATEGORY_FIRST_QUEST",
  "CATEGORY_MASTERY",
] as const;
export type AchievementKind = (typeof ACHIEVEMENT_KINDS)[number];

export type AchievementCategory = "FITNESS" | "HEALTH" | "CAREER" | "EDUCATION" | "HOBBIES";

export type AchievementDefinition = {
  code: string;
  title: string;
  description: string;
  xpReward: number;
  kind: AchievementKind;
  target: number;
  category: AchievementCategory | null;
  hidden: boolean;
  sortOrder: number;
};

type AchievementRow = Omit<AchievementDefinition, "sortOrder" | "category" | "hidden"> & {
  category?: AchievementCategory;
  hidden?: boolean;
};

const CATEGORY_LABELS: Record<AchievementCategory, string> = {
  FITNESS: "Fitness",
  HEALTH: "Health",
  CAREER: "Career",
  EDUCATION: "Education",
  HOBBIES: "Hobbies",
};

/** docs/ACHIEVEMENT_SYSTEM.md, Categories: the same four in each category. */
const CATEGORY_ACHIEVEMENT_XP = { firstQuest: 25, mastery: [100, 250, 500] } as const;
const CATEGORY_MASTERY_TARGETS = [10, 25, 50] as const;

function categoryAchievements(
  category: AchievementCategory,
  titles: [first: string, mastery10: string, mastery25: string, mastery50: string],
): AchievementRow[] {
  const label = CATEGORY_LABELS[category];
  const [firstTitle, ...masteryTitles] = titles;
  return [
  {
      code: toCode(firstTitle),
      title: firstTitle,
      description: `Complete your first ${label} quest.`,
      xpReward: CATEGORY_ACHIEVEMENT_XP.firstQuest,
      kind: "CATEGORY_FIRST_QUEST",
      target: 1,
      category,
  },
    ...masteryTitles.map((title, i): AchievementRow => ({
      code: toCode(title),
      title,
      description: `Reach Mastery ${CATEGORY_MASTERY_TARGETS[i]} in ${/^[AEIOU]/.test(label) ? "an" : "a"} ${label} skill.`,
      xpReward: CATEGORY_ACHIEVEMENT_XP.mastery[i],
      kind: "CATEGORY_MASTERY",
      target: CATEGORY_MASTERY_TARGETS[i],
      category,
    })),
  ];
}

function toCode(title: string): string {
  return title.toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "");
}

/**
 * The achievement catalog: docs/ACHIEVEMENT_SYSTEM.md (Achievements in the MVP, decided
 * 12/04/2026) and docs/XP_TABLES.md (Achievement XP). The seed loads it; sortOrder is
 * the order listed here, the order of the doc.
 */
const ACHIEVEMENT_ROWS: AchievementRow[] = [
  // Character Progression: no XP, the level-up is the reward.
  { code: "ADVENTURER", title: "Adventurer", description: "Reach Level 10.", xpReward: 0, kind: "CHARACTER_LEVEL", target: 10 },
  { code: "SEASONED_HERO", title: "Seasoned Hero", description: "Reach Level 20.", xpReward: 0, kind: "CHARACTER_LEVEL", target: 20 },
  { code: "LIVING_LEGEND", title: "Living Legend", description: "Reach Level 30, the level cap.", xpReward: 0, kind: "CHARACTER_LEVEL", target: 30 },
  // Daily Consistency: the main streak count (days covered by Ilyra's Grace don't add to it).
  { code: "SHOWING_UP", title: "Showing Up", description: "Reach a 3-day streak.", xpReward: 25, kind: "STREAK", target: 3 },
  { code: "BUILDING_MOMENTUM", title: "Building Momentum", description: "Reach a 7-day streak.", xpReward: 100, kind: "STREAK", target: 7 },
  { code: "RELENTLESS", title: "Relentless", description: "Reach a 30-day streak.", xpReward: 500, kind: "STREAK", target: 30 },
  { code: "IRON_WILL", title: "Iron Will", description: "Reach a 100-day streak.", xpReward: 1000, kind: "STREAK", target: 100 },
  { code: "UNBREAKABLE", title: "Unbreakable", description: "Reach a 365-day streak.", xpReward: 2500, kind: "STREAK", target: 365 },
  {
    code: "COMEBACK_STORY",
    title: "Comeback Story",
    description: "After a streak ends, build a new 30-day streak.",
    xpReward: 250,
    kind: "STREAK_COMEBACK",
    target: 30,
    hidden: true,
  },
  // Quest Completion: quests of any type.
  { code: "CHALLENGE_ACCEPTED", title: "Challenge Accepted", description: "Complete your first quest.", xpReward: 50, kind: "QUESTS_COMPLETED", target: 1 },
  { code: "BOUNTY_HUNTER", title: "Bounty Hunter", description: "Complete 10 quests.", xpReward: 50, kind: "QUESTS_COMPLETED", target: 10 },
  { code: "VETERAN_ADVENTURER", title: "Veteran Adventurer", description: "Complete 100 quests.", xpReward: 250, kind: "QUESTS_COMPLETED", target: 100 },
  { code: "WORLD_WALKER", title: "World Walker", description: "Complete 1,000 quests.", xpReward: 1000, kind: "QUESTS_COMPLETED", target: 1000 },
  { code: "TWO_ROADS", title: "Two Roads", description: "Complete one quest just as it was dealt and one you modified.", xpReward: 50, kind: "BOTH_QUEST_PATHS", target: 2 },
  // Categories
  ...categoryAchievements("FITNESS", ["Trailhead", "Stronger Than Yesterday", "Battle-Hardened", "Titan"]),
  ...categoryAchievements("HEALTH", ["Sanctuary Found", "Steady Vessel", "Deep Roots", "Evergreen"]),
  ...categoryAchievements("CAREER", ["Ambitious", "Climbing the Ladder", "Trusted Hand", "Master Craftsman"]),
  ...categoryAchievements("EDUCATION", ["Student", "Scholar", "Sage", "Archmage"]),
  ...categoryAchievements("HOBBIES", ["Curious Explorer", "Dedicated Practitioner", "Passion Pursued", "Master of the Craft"]),
];

/**
 * The achievement catalog, in the doc's order (sortOrder). Codes are database keys:
 * once live, never change one (the tests list them all, so a renamed title shows up).
 */
export const ACHIEVEMENTS: readonly AchievementDefinition[] = ACHIEVEMENT_ROWS.map((a, i) => ({
  ...a,
  category: a.category ?? null,
  hidden: a.hidden ?? false,
  sortOrder: i + 1,
}));

function achievement(code: string): AchievementDefinition {
  const found = ACHIEVEMENTS.find((a) => a.code === code);
  if (!found) throw new Error(`No achievement ${code} in the catalog`);
  return found;
}

/**
 * docs/ACHIEVEMENT_SYSTEM.md, Display: every character starts at Level 1, so level
 * achievements show from Level 2 (decided 12/05/2026).
 */
export const ACHIEVEMENT_DISPLAY = {
  levelShownFrom: 2,
} as const;

/** Unlocked by the first quest completion, already built in the slice (M5). */
export const CHALLENGE_ACCEPTED = achievement("CHALLENGE_ACCEPTED");
