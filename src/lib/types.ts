// Shapes the API returns. Browser-safe: pages render these and never work out game values.

import type { SleepRating } from "./sleep";
import type { FireStage } from "./streaks";
import type { Avatar, AvatarLook } from "./avatars";
import type { ActivityArt } from "./activityArt";
import type { Category } from "./categories";
import type { AttributeStep, OrbAttribute, Trophy } from "./guildHall";
import type { OwnDifficulty } from "./ownActivities";
import type { CreateQuestSource, PickBlock } from "./quests";
import type { ExerciseLimitation, InterestOption, Sex, TrainingFrequency } from "./intake";

export type ApiError = { error: { code: string; message: string; details?: unknown } };

/** The load pools that can fill up and lower XP (docs/ATTRIBUTES.md, Load Pools). */
export type EffortPool = "PHYSICAL" | "MENTAL";

export type QuestKind = "STANDARD" | "ELITE";

/** How rare a quest is. An upgrade raises it from Common (docs/QUEST_SYSTEM.md, Upgrades). */
export type QuestRarity = "COMMON" | "UNCOMMON" | "RARE" | "EPIC";

/** One entry of Loremancer Kren's Codex: a short explanation of why something in the app works. */
export type CodexEntryView = {
  level: number;
  /** The one that opens the Codex itself. */
  first: boolean;
  title: string;
  text: string;
  source: string;
};

/** What a level opens. `modifyQuests` is changing cards and creating quests; `statusEffects` is buffs and debuffs. */
export type LevelUnlocksView = {
  questSlots: number;
  eliteSlots: number;
  skillSlots: number;
  /** How many cards every new offer deals from now on, or null when that doesn't change. */
  offerCards: number | null;
  modifyQuests: boolean;
  statusEffects: boolean;
  /** Quest upgrades: offered from now on, offered more often, or null. */
  questUpgrades: "NEW" | "BETTER" | null;
  /** The identity title: the first one, a higher tier, the last tier, or null. */
  title: "FIRST" | "HIGHER" | "FINAL" | null;
  /** A new look for the avatar. */
  avatarLook: boolean;
  /** A recap of the journey so far. */
  recap: boolean;
  /** Choosing a few quests as the day's focus. */
  dailyFocus: boolean;
  /** Skills and attributes fade when they go unused. */
  skillUpkeep: boolean;
  /** The Codex entries that open, or null. */
  codex: CodexEntryView[] | null;
};

/** A skill or attribute that's about to fade, or that has (docs/LEVEL_UNLOCKS.md, Skill Upkeep). */
export type UpkeepView = {
  /** The first loss comes on this game date if nothing is logged before it. Null when it isn't close. */
  fadesOn: string | null;
  /** Below its best: the level it had then, and whether it has been practiced since. */
  faded: { bestLevel: number; recovering: boolean } | null;
};

/**
 * The day's focus (docs/LEVEL_UNLOCKS.md, Daily Focus). `active` and `choices` are ids of quests on the
 * sheet: the ones in the focus, and every one that can be. `finished` are today's focus quests that
 * are done, which keep their places among the `max`.
 */
export type FocusView = {
  /** Whether to ask now, after the other morning questions. */
  askNow: boolean;
  max: number;
  active: string[];
  choices: string[];
  finished: { id: string; kind: QuestKind; rarity: QuestRarity; art: ActivityArt; activityName: string }[];
};

/** How a focus quest went on a day. RESTING has progress, and didn't move that day. */
export type FocusOutcome = "FINISHED" | "MOVED" | "RESTING" | "NOT_STARTED";

/** A skill in a recap, with the mastery it had then. */
export type RecapSkill = { name: string; mastery: number };

/** An attribute's level at the start and the end of what a recap covers. */
export type RecapAttribute = { code: string; name: string; from: number; to: number };

/** What a character did up to Level 10, or from there to Level 20 (docs/LEVEL_UNLOCKS.md, Level Recaps). */
export type RecapView = {
  level: number;
  /** The game date it was saved on. */
  reachedOn: string;
  /** Whether it covers everything so far, and not only what came after an earlier recap. */
  fromStart: boolean;
  title: string | null;
  questsCompleted: number;
  minutesLogged: number;
  /** In days. */
  bestStreak: number;
  topSkills: RecapSkill[];
  /** Only the attributes that went up. */
  attributes: RecapAttribute[];
  /** False until the player closes it the first time. It opens by itself until then. */
  opened: boolean;
};

/** Moments the UI can show after an action (docs/IMPLEMENTATION_SPEC.md, API Routes). */
/** A bar that just filled: `newInLevel` is how much of `into` is new, and `added` is all that was earned. */
export type QuestGainBar = {
  /** The level it's drawn at. One that reached the next level is drawn full, at the level before it. */
  level: number;
  added: number;
  into: number;
  /** Null at the top level. */
  forNext: number | null;
  newInLevel: number;
};

/** Character XP. While some is still owed after a correction, the bar doesn't move. */
export type QuestCharacterGain = QuestGainBar & { xpOwed: number };

/**
 * What finishing a quest brought, for its screen (R11.4). The character's XP is the quest's and that of the log
 * that finished it. Mastery and the attribute are that log's own. When one log finishes several quests,
 * its share is in the first.
 */
export type QuestGains = {
  character: QuestCharacterGain;
  /** Null when the skill isn't in a slot, because its mastery is hidden, or for a later quest. */
  mastery: (QuestGainBar & { skillName: string; art: ActivityArt }) | null;
  /** Null for an activity that builds no attribute, or for a later quest. */
  attribute: (QuestGainBar & { name: string; code: string }) | null;
};

export type GameEvent =
  | { type: "XP_GAINED"; amount: number }
  /**
   * `tier` is what the character is called from Level 10, 20 or 30 on, when it reached one. `lookBefore`
   * is what the avatar wore until now.
   */
  | { type: "LEVEL_UP"; from: number; to: number; tier: string | null; lookBefore: AvatarLook; unlocks: LevelUnlocksView }
  | { type: "NEW_SKILL"; skillId: string; skillName: string }
  | { type: "SKILL_LEVEL_UP"; skillId: string; skillName: string; from: number; to: number }
  /**
   * `xpPaid` is after diminishing returns; `reducedPool` is the pool that lowered it, if any.
   * `related` names the activities an upgrade added to an Elite quest. `finishedBy` is the log that
   * reached the last target. The amounts are what the quest asked for.
   */
  | {
      type: "QUEST_COMPLETED";
      questId: string;
      kind: QuestKind;
      rarity: QuestRarity;
      activityName: string;
      targetAmount: number;
      unit: string;
      sessions: number | null;
      related: string[];
      finishedBy: string;
      xpPaid: number;
      reducedPool: EffortPool | null;
      gains: QuestGains;
    }
  /** A log edit left a completed quest short of its target. */
  | { type: "QUEST_UNDONE"; questId: string; activityName: string; outcome: UndoneQuestOutcome }
  /** A change to the buffs a completed quest was paid with changed its XP. */
  | { type: "QUEST_XP_CHANGED"; questId: string; activityName: string; from: number; to: number }
  | { type: "ACHIEVEMENT_UNLOCKED"; code: string; title: string; description: string; xpReward: number }
  /**
   * Everything a character already qualified for as R3 went live, given at once (R3.3).
   * Shown as one moment. `xpTotal` is the XP they add up to.
   */
  | {
      type: "ACHIEVEMENTS_BACKFILLED";
      achievements: { code: string; title: string; xpReward: number }[];
      xpTotal: number;
    }
  /**
   * Mastery earned while skills weren't in a slot, shown at once when one is slotted, or for
   * past logs as Q7 went live. `mastery` is what each has now, and `achievements` are the mastery
   * achievements it brought. `returning` is a skill back in a slot after leaving one, whose
   * `xpGained` is only what it earned since.
   */
  | {
      type: "MASTERY_REVEALED";
      skills: { skillName: string; mastery: number; xpGained: number }[];
      returning: boolean;
      achievements: { code: string; title: string; xpReward: number }[];
    }
  /** A new identity title: the first, a higher tier of the same one, or another. */
  | { type: "TITLE_CHANGED"; title: string; specialization: string; change: "FIRST" | "HIGHER" | "NEW" }
  /** A recap was saved. It opens after the other moments. */
  | { type: "RECAP_READY"; recap: RecapView }
  /**
   * Kren's Codex opened for a character past the level it opens at, once. `others` is how many more
   * entries are open. A level-up that opens the Codex shows it itself.
   */
  | { type: "CODEX_OPENED"; entry: CodexEntryView; others: number }
  /** An attribute reached a new level (R5.3). `name` is the attribute's, such as "Strength". */
  | { type: "ATTRIBUTE_LEVEL_UP"; name: string; from: number; to: number }
  /** A skill or attribute that had faded is back to a level it had before. */
  | { type: "MASTERY_RESTORED"; skillName: string; to: number }
  | { type: "ATTRIBUTE_RESTORED"; name: string; to: number }
  /**
   * A character's past days, credited once as attributes went live (R5.3). Shown as one
   * moment. Lists the attributes those days built.
   */
  | { type: "ATTRIBUTES_BACKFILLED"; attributes: { name: string; level: number }[] }
  /**
   * The new log started a buff, which helps from the next thing the player does. `again` is one
   * that was running and starts its hours over. `since` is when it started, or null for just
   * now. `endsAt` is null for the rest of the day.
   */
  | { type: "BUFF_STARTED"; name: string; does: string; again: boolean; since: string | null; endsAt: string | null }
  | { type: "NEW_OFFER"; kind: QuestKind; slotIndex: number; offerId: string }
  /**
   * The first log of a game day: `gameDate` will count toward the streak once it's judged.
   * `today` is false for a late-night log that counts for the day that just ended.
   */
  | { type: "STREAK_DAY_MARKED"; gameDate: string; today: boolean }
  /** The device's time zone differed from the saved one, so it's now the character's (R4.2). */
  | { type: "TIME_ZONE_CHANGED"; timeZone: string }
  /** Days (or weeks) judged at a day change. `graceHeld` and `count` are after the judging. */
  | { type: "STREAK_GRACE_EARNED"; streak: StreakName; earned: number; graceHeld: number; count: number; message: string }
  | { type: "STREAK_GRACE_USED"; streak: StreakName; used: number; graceHeld: number; count: number; message: string }
  | { type: "STREAK_BROKEN"; streak: StreakName; endedAt: number; message: string }
  /** A log added to an earlier day undid a break: the streak runs on. */
  | { type: "STREAK_RESTORED"; streak: StreakName; graceHeld: number; count: number; message: string }
  /** A log added to an earlier day gave back the Grace spent on it. */
  | { type: "STREAK_GRACE_RETURNED"; streak: StreakName; graceHeld: number; count: number; message: string };

/** Which bar color an achievement uses: one per kind of progress (R3.4). */
export type AchievementProgressKind = "level" | "streak" | "quests" | "mastery";

/**
 * The Achievements tab (docs/ACHIEVEMENT_SYSTEM.md, Display). `inProgress` holds the
 * achievements with progress started, closest to finished first, measured in their own
 * terms (Level 7 of 10, 13 of 25 mastery). `earned` is newest first.
 */
export type AchievementsView = {
  inProgress: {
    code: string;
    title: string;
    description: string;
    xpReward: number;
    progressKind: AchievementProgressKind;
    /** What a mastery achievement is about. Null for the rest. */
    category: Category | null;
    current: number;
    target: number;
  }[];
  earned: { code: string; title: string; description: string; xpReward: number; unlockedAt: string }[];
};

/** Which streak something is about, and what it counts. `name` is null for the main streak. */
export type StreakName = { name: string | null; unit: "day" | "night" | "week" };

/** A streak on the character sheet (R2.4, R6.5). The count goes up when a day or week is judged. */
export type StreakView = StreakName & {
  count: number;
  best: number;
  graceHeld: number;
  graceProgress: number;
  /** Marks needed for the next Grace ("7 of 12"). */
  graceNeeded: number;
  /**
   * Whether today will count once it's judged: it has a log, or for Well Rested! a check-in of
   * Decent or better. For a weekly streak, whether the week so far has enough.
   */
  todayMarked: boolean;
  /** A weekly streak's week so far ("2 of 3 this week"). Null for a daily one. */
  week: { activeDays: number; target: number } | null;
  /** The streak's active message with the count filled in, or null with no streak running. */
  message: string | null;
};

/** One of the six attributes on the Character tab (docs/ATTRIBUTES.md, How Attributes Are Shown). */
export type AttributeView = {
  code: string;
  name: string;
  /** What builds it, in a few words. */
  builtBy: string;
  /** 1 to 20. */
  level: number;
  pointsIntoLevel: number;
  /** Null at the top level, like `sessionsToNextLevel`. */
  pointsForNextLevel: number | null;
  sessionsToNextLevel: number | null;
  /** Null when it's at its best and isn't about to fade. */
  upkeep: UpkeepView | null;
  /** What its logs of the last `days` game dates add up to. */
  recent: {
    days: number;
    logs: number;
    /** Minutes of the logs measured in time. */
    minutes: number;
    /** Whether every one of those logs is measured in time. */
    allTimed: boolean;
    /** The attribute's level before those days, or null when it hasn't gone up since. */
    upFrom: number | null;
  };
};

/** An active buff or debuff on the Character tab (docs/BUFFS_DEBUFFS.md, Display). */
export type EffectView = {
  name: string;
  kind: "BUFF" | "DEBUFF";
  /** "+10% Education and Career mastery XP". */
  does: string;
  /** For a debuff, what the day before held, said gently. */
  note: string | null;
  endsAt: string;
  earnedBy: { id: string; activityName: string; art: ActivityArt; amount: number; unit: string }[];
  /** For Well Rested, the check-in's rating. */
  checkIn: SleepRating | null;
};

/** The morning sleep check-in (docs/SLEEP_SYSTEM.md). */
export type SleepCheckInView = {
  /** Null until the player has checked in. */
  rating: SleepRating | null;
  /** What the rating gives: "+10% XP from everything". Null for a rough night, or none yet. */
  does: string | null;
  /** Whether to ask on opening the app: not answered and not put away today. */
  askNow: boolean;
};

export type SkillOption = {
  id: string;
  name: string;
  category: Category;
  specialization: string;
};

export type SkillsByCategory = Record<Category, SkillOption[]>;

/** The interests a player can pick, by life category. */
export type InterestsByCategory = Record<Category, InterestOption[]>;

/** GET /api/skills. */
export type SkillsResponse = { skills: SkillsByCategory; interests: InterestsByCategory };

export type ActivityOption = {
  code: string;
  activityGroup: string;
  name: string;
  aliases: string[];
  intensity: "LIGHT" | "MODERATE" | "HEAVY";
  category: Category;
  specialization: string;
  skillId: string;
  skillName: string;
  unit: string;
  defaultAmount: number;
  maxAmountPerLog: number;
  /**
   * The amount this version starts at when the amount picks the version (0 for Light), for its
   * safety note. Null when its versions are different actions, and the player says which one.
   */
  startsAt: number | null;
  /** A short "listen to your body" line for an activity with real physical risk, or null. */
  safetyNote: string | null;
  /** False for a night's sleep, which isn't logged through the activity log. */
  loggable: boolean;
  /** The attribute it builds, such as "STR". */
  attribute: string;
  /** Whether a quest card can be changed into it. */
  canBeQuest: boolean;
  /** What it asks for as an Elite quest (no sessions: a project), or null when it can't be one. */
  elite: { sessions: number | null } | null;
  /** The player created it (R12.2). */
  own: boolean;
  art: ActivityArt;
};

/** `quickPicks` are activity groups: each activity is one pick, whatever its versions. */
export type ActivitiesResponse = {
  activities: ActivityOption[];
  quickPicks: string[];
  /** The player has as many activities of their own as they can. */
  ownFull: boolean;
};

/** The amount a version was last logged with. Lists of these go newest first, one per version. */
export type LastLog = { activityCode: string; amount: number };

export type LogView = {
  id: string;
  /** The day it counts for, "YYYY-MM-DD". */
  gameDate: string;
  activityCode: string;
  activityGroup: string;
  /** Logs with the same one share the day's 2 rewarded logs, such as Run and the player's copy of it. */
  rewardGroup: string;
  activityName: string;
  art: ActivityArt;
  skillName: string;
  unit: string;
  amount: number;
  /** The activity's safety note, or null. A new log with one is followed by the take-care line. */
  safetyNote: string | null;
  /** When the player finished it. */
  doneAt: string;
  rewarded: boolean;
  characterXp: number;
  /** 0 when the log was past the daily limit, or its skill isn't in a slot (its mastery is hidden). */
  skillXp: number;
  /** Some of it counted double, because the skill had faded. */
  skillXpDoubled: boolean;
  /** The load pool that was too full for this log's whole XP, or null when none lowered it. */
  reducedPool: EffortPool | null;
  /** The day's character XP from activities had run out before this log. */
  capReached: boolean;
  /** What it built, or null for an activity that builds no attribute yet (Vitality is on hold). */
  attribute: LogAttributeView | null;
  /** Set when it raised its skill's mastery, for a skill in a slot. `restored`: back to one it had before. */
  masteryUp: { to: number; restored: boolean } | null;
  /** Whether it can be edited or deleted: its day is still open, or it was added later less than 2 hours ago. */
  canEdit: boolean;
  /** When a log added to an earlier day can't be changed any more, while it still can. Null for the rest. */
  changeableUntil: string | null;
};

/** What one log added to its attribute, and the attribute's bar right after it. */
export type LogAttributeView = {
  name: string;
  /** Points, after the daily credit rules. 0 when the day had already given all it could. */
  added: number;
  pointsIntoLevel: number;
  /** Null at the top level. */
  pointsForNextLevel: number | null;
  /** How much of `pointsIntoLevel` is this log's. */
  newInLevel: number;
};

/** What a day has added up to so far, next to its logs: End the day opens with it. */
export type DayRecapView = {
  /** Character XP from that day's logs, quests and achievements. */
  xpEarned: number;
  /** The day's focus quests, and where that day left each one. */
  focus: {
    id: string;
    activityName: string;
    outcome: FocusOutcome;
    progress: number;
    target: number;
    unit: string;
    /** The day's part of an Elite session that wasn't finished. */
    partOfSession: { amount: number; of: number; unit: string } | null;
  }[];
  questsCompleted: { id: string; activityName: string; related: string[]; xpPaid: number }[];
  /**
   * What that day's logs moved forward, one entry for each thing a quest asks for. `progress` is
   * where that day left it. `partOf` names the Elite quest an upgrade added it to, or is null for
   * a quest's own activity.
   */
  questsMoved: {
    id: string;
    activityName: string;
    partOf: string | null;
    unit: string;
    movedBy: number;
    progress: number;
    targetAmount: number;
  }[];
  achievements: { code: string; title: string; xpReward: number }[];
  /** Buffs the day's logs earned, even ones that have run out, and debuffs for the day after. */
  effects: { name: string; kind: "BUFF" | "DEBUFF"; does: string }[];
};

/** A day that's still open: its logs, oldest first, and its recap. */
export type OpenDay = {
  gameDate: string;
  logs: LogView[];
  /** Character XP from its logs, after corrections. */
  logXp: number;
  recap: DayRecapView;
  /** The instants the day starts and This morning and This afternoon mean on it, for the log form. */
  times: { startsAt: string; morningAt: string; afternoonAt: string };
};

/** An earlier day the player can log to. The app sends its `id` back, never a date. */
export type OtherDay = Pick<OpenDay, "gameDate" | "times"> & {
  id: string;
  /** The activity group of each log it has. */
  logged: string[];
};

/** An earlier day's logs that can still be changed for a while. */
export type LateDay = Pick<OpenDay, "gameDate" | "logs" | "logXp" | "times">;

export type TodayLogs = OpenDay & {
  /** In the late-night window: the day that just ended, whose logs can still be changed. */
  lateNight: OpenDay | null;
  /** The days Another day lists on the log form, newest first. */
  otherDays: OtherDay[];
  /** Logs added to an earlier day that can still be changed, by day, newest first. */
  late: LateDay[];
  /** When each active quest was picked: only what was done after that counts toward it. */
  questPicks: { activityGroup: string; pickedAt: string }[];
  /** What the log form starts with. */
  lastLogs: LastLog[];
};

/** POST /api/logs, PATCH and DELETE /api/logs/[id]. */
export type LogActionResponse = {
  character: CharacterSheet;
  today: TodayLogs;
  events: GameEvent[];
  /** The log that was made or changed (null after a delete). */
  log: LogView | null;
};

/**
 * What becomes of a completed quest a log edit undid: back in its slot, closed because the slot
 * has a new quest, or ended because it's an Elite quest whose time is up.
 */
export type UndoneQuestOutcome = "RETURNS" | "SLOT_TAKEN" | "TIME_UP";

/**
 * Sent with a 409 EDIT_WARNING: what the edit would take back. A skill's `to` of 0 means back to
 * not started. The character level never drops, so it isn't here.
 */
export type EditWarningDetails = {
  skills: { skillName: string; from: number; to: number }[];
  quests: { activityName: string; xpTakenBack: number; outcome: UndoneQuestOutcome }[];
  /** Quests that stay completed but would pay less, because a buff they were paid with goes. */
  lowered: { activityName: string; xpTakenBack: number }[];
  achievements: { title: string; xpTakenBack: number }[];
  /**
   * Streaks that a late log had kept going. `graceFor` is the day that would use one of Ilyra's
   * Grace instead, or null.
   */
  streaks: (StreakName & { from: number; to: number; graceFor: string | null })[];
};

/**
 * Sent with a 409 LATE_NIGHT_ANSWER_NEEDED: the day "It's late. Did this happen on …?"
 * names. Send the log (or End the day) again with `lateNight` YES or NO.
 */
export type LateNightDetails = { gameDate: string };

/** The answer to the late-night question: yes is the day that just ended, no is today. */
export type LateNightAnswer = "YES" | "NO";

/** The short close that sums up an ended day (docs/LOGOUT_RITUAL.md). */
export type DayCloseView = {
  gameDate: string;
  /** False when End the day closed the day that just ended, after midnight. */
  today: boolean;
  /** Character XP from that day's logs, quests and achievements. */
  xpEarned: number;
  questsCompleted: { id: string; activityName: string }[];
  /** The count goes up when the day is judged; `dayMarked` says whether this one will count. */
  streak: { count: number; dayMarked: boolean };
};

/** The guild hall (docs/IMPLEMENTATION_SPEC.md, R13.6): everything in it, worked out from what's saved. */
export type HallView = {
  /** The newest achievements, newest first. */
  trophies: { code: string; title: string; trophy: Trophy }[];
  /** Whether the first of them was earned on the day the hall is shown for. */
  newToday: boolean;
  /** How many of the last `orbDays` days each attribute was trained, and how bright its orb is. */
  orbs: { attribute: OrbAttribute; name: string; days: number; step: AttributeStep }[];
  orbDays: number;
  /** Every orb is bright enough for the hearth to burn white-gold. */
  balanced: boolean;
  avatar: Avatar | null;
  look: AvatarLook;
};

/** GET /api/hall. */
export type HallResponse = { hall: HallView; /** The last day's, while it can be seen again or is about to play. */ journey: JourneyView | null };

/** One activity on the day's path, with everything it brought. */
export type JourneyStop = {
  id: string;
  activityName: string;
  amount: number;
  unit: string;
  doneAt: string;
  /** How far into the day it was done, from 0 to 1. Everything after midnight is at 1. */
  share: number;
  /** The code of the attribute it trained. */
  attribute: string;
  /** Null for an activity that builds no attribute yet. */
  gain: { name: string; added: number } | null;
  /** How many quests it finished. */
  questsCompleted: number;
  /** The character level it brought, or null. */
  level: number | null;
  /** The titles of the achievements it earned. */
  achievements: string[];
};

/** A day to watch again: its activities in the order they were done, and what it did to the hall's orbs. */
export type JourneyView = {
  gameDate: string;
  stops: JourneyStop[];
  /** As they stood that evening, with each one's step the evening before and whether the day trained it. */
  orbs: (HallView["orbs"][number] & { before: AttributeStep; trained: boolean })[];
  /** Whether the hearth burned white-gold that evening, and the evening before. */
  balanced: boolean;
  balancedBefore: boolean;
};

/** POST /api/day/end. */
export type EndDayResponse = { character: CharacterSheet; events: GameEvent[]; close: DayCloseView; hall: HallView; /** Null with nothing logged. */ journey: JourneyView | null };

export type LevelView = {
  level: number;
  totalXp: number;
  xpIntoLevel: number;
  /** Null at the level cap. */
  xpForNextLevel: number | null;
  isMaxLevel: boolean;
  /** Character XP a correction took back that the level needed; repaid before the bar moves. Always 0 for skills. */
  xpOwed: number;
};

export type SkillSlotView = {
  slotIndex: number;
  skillId: string;
  name: string;
  category: Category;
  /** Its icon, and the attribute most of its activities train. */
  art: ActivityArt;
  /** False until the skill's first log takes it to Level 1. */
  unlocked: boolean;
  /**
   * The kinds of quest it can create now, both when both kinds of slot are open. Empty below
   * Level 2, and for Camping, which has only Elite quests, while no Elite slot is open.
   */
  createKinds: QuestKind[];
  progress: LevelView;
  /** Null when it's at its best and isn't about to fade. */
  upkeep: UpkeepView | null;
  /** The game date its skill can be swapped again, or null when it can be now. */
  nextSwapOn: string | null;
};

export type QuestCardView = {
  position: number;
  activityCode: string;
  art: ActivityArt;
  activityName: string;
  skillName: string;
  category: Category;
  unit: string;
  /** For an Elite quest, what one session takes in a day, or the whole project. */
  targetAmount: number;
  /** The sessions an Elite quest asks for. Null for a project, and for a Standard quest. */
  sessions: number | null;
  xpReward: number;
  safetyNote: string | null;
  mentor: { speaker: string; line: string };
  /** What Reset card brings back, or null for a card that's as it was dealt. */
  dealt: { activityName: string; unit: string; targetAmount: number; xpReward: number } | null;
  /** Why it can't be picked right now, or null when it can. */
  blocked: PickBlock | null;
  /** Its load pool, when that's already full today and the quest would pay less. */
  fullPool: EffortPool | null;
};

export type QuestOfferView = {
  id: string;
  kind: QuestKind;
  /** How many days an Elite quest gives, after the day it's accepted. Null for a Standard one. */
  days: number | null;
  /** The flat XP a changed card pays, or null when its cards can't be changed yet. */
  modifiedXp: number | null;
  /** The slot's rerolls for today, to use on any of its cards. */
  rerolls: { left: number; perDay: number };
  cards: QuestCardView[];
};

/** One of the activities a player created, for the list in Settings. */
export type OwnActivityView = {
  id: string;
  name: string;
  /** The catalog activity it copies, or null for standard amounts. */
  like: { activityGroup: string; name: string } | null;
  difficulty: OwnDifficulty;
  skillId: string;
  skillName: string;
  category: Category;
  art: ActivityArt;
  /** Whether a quest can be created from it, once quests can be. A copy of a nap can't. */
  canBeQuest: boolean;
};

/** GET /api/own-activities: the player's activities, by name. */
export type OwnActivitiesResponse = { activities: OwnActivityView[]; max: number };

/** POST /api/own-activities: the catalog with the new activity in it, and its activity group. */
export type OwnActivityCreated = { catalog: ActivitiesResponse; activityGroup: string };

/** PATCH and DELETE /api/own-activities/[id]. */
export type OwnActivityChanged = CharacterResponse & { own: OwnActivitiesResponse };

/** An offer made with "Create a quest for ...", for the slot it would fill. */
export type CreatedOfferView = QuestOfferView & {
  slotIndex: number;
  /** The attribute's code, the skill's id or the player's own activity's, and its name. */
  source: CreateQuestSource;
};

/** One thing a quest would ask for, on the upgrade question. */
export type QuestAskView = {
  art: ActivityArt;
  activityName: string;
  unit: string;
  targetAmount: number;
  /** Sessions, for an Elite quest that asks for them. */
  sessions: number | null;
  safetyNote: string | null;
};

/**
 * A quest that was picked and rolled an upgrade. It holds its slot, and starts once the player
 * answers: with the upgrade or as it was picked.
 */
export type UpgradeOfferView = {
  questId: string;
  kind: QuestKind;
  /** The quest as it was picked. */
  picked: { asks: QuestAskView[]; xpReward: number };
  /** What it would become. Null when nothing it could be is open to the player any more. */
  upgrade: { rarity: QuestRarity; asks: QuestAskView[]; xpReward: number } | null;
};

export type ActiveQuestView = {
  id: string;
  rarity: QuestRarity;
  activityCode: string;
  art: ActivityArt;
  activityName: string;
  skillName: string;
  /** ISO time of the pick. Only logs made after it count. */
  pickedAt: string;
  unit: string;
  targetAmount: number;
  progress: number;
  /** What the Turn in button fills in: the amount still needed, up to what one log can hold. */
  remaining: number;
  /** It hasn't moved for a while, so its panel asks "Still on your path?". */
  stale: boolean;
  /** Its card's XP times its rarity. */
  xpReward: number;
  safetyNote: string | null;
  mentor: { speaker: string; line: string };
};

/** One thing an active Elite quest asks for. */
export type EliteObjectiveView = {
  id: string;
  activityCode: string;
  art: ActivityArt;
  activityName: string;
  skillName: string;
  unit: string;
  /** What one session takes in a day, or the whole project. */
  amount: number;
  /** The sessions asked for, or null for a project. */
  sessions: number | null;
  /** The sessions done of `needed`, or the project's amount. */
  progress: number;
  needed: number;
  done: boolean;
  /** For sessions: what today's logs add up to so far, and whether that already made one. */
  today: { amount: number; sessionDone: boolean } | null;
  /** What Turn in fills in: the amount the next session or the project still needs, up to what one log can hold. */
  remaining: number;
  safetyNote: string | null;
};

export type ActiveEliteQuestView = {
  id: string;
  rarity: QuestRarity;
  /** Its own activity first, then the related ones an upgrade added. */
  objectives: EliteObjectiveView[];
  /** The last game date it runs through. It ends when that day closes, at 3:00 AM. */
  endsOn: string;
  /** Days left after today: 0 on the last one. */
  daysLeft: number;
  /** Its last day was yesterday: it waits until midnight for what's logged to the days it ran. */
  waitsFor: { dayId: string; gameDate: string } | null;
  /** Its card's XP times its rarity. */
  xpReward: number;
  mentor: { speaker: string; line: string };
};

/** An Elite quest slot: its quest, a picked one waiting on its upgrade, its cards, or the date its next cards come. */
export type EliteSlotView = {
  slotIndex: number;
  quest: ActiveEliteQuestView | null;
  upgrade: UpgradeOfferView | null;
  offer: QuestOfferView | null;
  /** After a completed quest: the game date the slot gets new cards. */
  nextCardsOn: string | null;
};

export type CompletedQuestView = {
  id: string;
  art: ActivityArt;
  kind: QuestKind;
  rarity: QuestRarity;
  activityName: string;
  /** The activities an upgrade added to an Elite quest. */
  related: string[];
  unit: string;
  targetAmount: number;
  /** The sessions an Elite quest asked for. Null for a project, and for a Standard quest. */
  sessions: number | null;
  /** What it paid, which diminishing returns can make less than its card said. */
  xpPaid: number;
  completedAt: string;
};

export type QuestSlotView = {
  slotIndex: number;
  quest: ActiveQuestView | null;
  /** A picked quest waiting on its upgrade. */
  upgrade: UpgradeOfferView | null;
  offer: QuestOfferView | null;
};

export type DayView = {
  /** Follows the player's device. */
  timeZone: string;
  bedtime: string;
  wakeTime: string;
};

/** The player's answers to the character creation intake. Null or empty: not answered. */
export type IntakeAnswers = {
  birthYear: number | null;
  sex: Sex | null;
  weightKg: number | null;
  strengthFrequency: TrainingFrequency | null;
  cardioFrequency: TrainingFrequency | null;
  exerciseLimitation: ExerciseLimitation | null;
  /** Catalog specializations, in the order picked. */
  interests: string[];
};

/** The first and last birth year accepted today. Anyone born after `latest` is under 18. */
export type YearRange = { earliest: number; latest: number };

export type IntakeView = {
  /** False for a character made before the intake that hasn't answered it yet. */
  complete: boolean;
  answers: IntakeAnswers;
  birthYears: YearRange;
};

/** What saving settings (the sleep schedule or the intake answers) did. */
export type SettingsOutcome = "SAVED" | "NOTHING_CHANGED";

/** PATCH /api/character/settings and PATCH /api/character/intake. */
export type SettingsResponse = { character: CharacterSheet; events: GameEvent[]; outcome: SettingsOutcome };

export type CharacterSheet = {
  name: string;
  /** Null for a character made before avatars, who is asked to pick one. */
  avatar: Avatar | null;
  /** The level whose look the character has earned. Every avatar shows the same one. */
  look: AvatarLook;
  /** The identity title, such as "Musician". Null below Level 10, or while nothing has given one. */
  title: string | null;
  character: LevelView;
  /** "YYYY-MM-DD", the player's current game date. */
  gameDate: string;
  day: DayView;
  intake: IntakeView;
  /**
   * `empty` lists the unlocked slots with no skill yet, which the player is prompted to fill.
   * `suggested` are the skills to suggest for one, or for a swap, best first. `swapDays` is how
   * long a slot waits after a swap.
   */
  skillSlots: {
    unlocked: number;
    slots: SkillSlotView[];
    empty: number[];
    suggested: { id: string; name: string }[];
    swapDays: number;
  };
  /** Each slot's quest or its Random cards. */
  questSlots: QuestSlotView[];
  /** The Elite slots, from Level 5. */
  eliteSlots: EliteSlotView[];
  /** Today's focus. Null below Level 7. */
  focus: FocusView | null;
  /** Today's cards from an attribute or a skill, beside the Random ones. */
  createdOffers: CreatedOfferView[];
  /**
   * Modifying cards and creating quests: whether to show the walkthrough, the flat XP a modified
   * Standard quest pays, and the kinds of quest an attribute can create now (none below Level 2).
   */
  modifyQuests: { guideDue: boolean; xp: number; attributeKinds: QuestKind[] };
  /** The numbers the introduction to Elite quests names while it's still to be shown, or null. */
  eliteGuide: { days: number; waitDays: number; xpMin: number; xpMax: number } | null;
  /** The open entries of Kren's Codex, in order, or null before it opens. */
  codex: CodexEntryView[] | null;
  /** The next level that unlocks something, or null past the last one. */
  nextUnlock: ({ level: number } & LevelUnlocksView) | null;
  /** Whether the quest log asks "Want fresh quests for today?". */
  freshQuestsDue: boolean;
  /** How many quests the character has completed in all. */
  questsCompleted: number;
  /** The most recent completed quests, newest first. */
  completedQuests: CompletedQuestView[];
  achievements: AchievementsView;
  /** The saved recaps, newest first. */
  recaps: RecapView[];
  attributes: AttributeView[];
  /** The buffs and debuffs active now. Null below the level that unlocks them. */
  effects: EffectView[] | null;
  /** Today's sleep check-in. Null below Level 2 and from midnight to 3:00 AM. */
  sleepCheckIn: SleepCheckInView | null;
  /** Whether the daily login screen comes up before everything but the question about yesterday. */
  loginDue: boolean;
  /** Whether the journey of a day that ended by itself plays right before it. */
  journeyDue: boolean;
  streak: StreakView;
  /**
   * The main streak's fire: how big it is (null while unlit) and the days until it grows (null when
   * it can't, or while no day is counted yet).
   */
  fire: { stage: FireStage | null; daysToGrow: number | null };
  /** The named streaks the player has: Well Rested! and Forged Weekly!, once each has begun. */
  namedStreaks: StreakView[];
  /** Whether the player has ended today with End the day. Logging still works. */
  dayEnded: boolean;
  /**
   * The question about yesterday (docs/LOGOUT_RITUAL.md, Logging for Another Day), which comes
   * before anything else: set from 3:00 AM until midnight when nothing was logged on it, until the
   * player answers.
   */
  yesterdayQuestion: { dayId: string; gameDate: string } | null;
};

export type CharacterResponse = { character: CharacterSheet; events: GameEvent[] };

export type QuestsResponse = Pick<CharacterSheet, "questSlots" | "eliteSlots" | "freshQuestsDue" | "questsCompleted" | "completedQuests">;
