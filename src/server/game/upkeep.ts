// Skill upkeep: attributes and the mastery of skills in a slot fade when they go unused
// (docs/ATTRIBUTES.md, Decay and Recovery; docs/CHARACTER_AND_MASTERY.md, Fading; R10.4 of
// docs/IMPLEMENTATION_SPEC.md).
//
// Fading is never saved. What was earned is, and the total is worked out from it day by day, so a
// log added, changed or deleted later always gives the total it would have given on time.

import { SKILL_UPKEEP } from "./config";
import { shiftGameDate, type GameDate } from "./gameDay";

/** When a skill was in a slot: from the game date it was put in, to the one it was taken out on. */
export type SlotStay = { from: GameDate; to: GameDate | null };

export type FadeRules = {
  /** The game date the days start on, at Level 13, or null while nothing fades. */
  startsOn: GameDate | null;
  /** Dates a time zone change skipped. They aren't days without practice. */
  passedOver: readonly GameDate[];
  /** A skill fades only in a slot. Null for an attribute, which always can. */
  stays: readonly SlotStay[] | null;
  lossPercent: number;
  /** Mastery XP is always a whole number. Attribute points aren't. */
  whole: boolean;
  /**
   * The last day that's settled: a loss waits until the day before it is. Null works every loss
   * out by its date, for totals that must come out the same whenever they're worked out.
   */
  settledThrough: GameDate | null;
};

export type Upkeep = {
  total: number;
  best: number;
  /** The first loss is close: the game date it comes on if nothing is logged before. */
  fadesOn: GameDate | null;
  /** Below its best and practiced since the last loss. */
  recovering: boolean;
};

/** What one loss leaves of `total`. */
function afterLoss(total: number, best: number, { lossPercent, whole }: FadeRules): number {
  const loss = (total * lossPercent) / 100;
  const floor = (best * SKILL_UPKEEP.floorPercent) / 100;
  return whole ? Math.max(Math.ceil(floor), total - Math.round(loss)) : Math.max(floor, total - loss);
}

/**
 * What earning `amount` adds: double until the total is back at its best, then the usual amount.
 * So fading on purpose gains nothing (EX-XP-023).
 */
export function recovered(amount: number, missing: number, whole: boolean): number {
  const toRecover = missing / SKILL_UPKEEP.recoveryRate;
  const gain = amount <= toRecover ? amount * SKILL_UPKEEP.recoveryRate : missing + (amount - toRecover);
  return whole ? Math.floor(gain) : gain;
}

/**
 * Follows one skill's or attribute's total through the days. `start` is what it had earned before
 * the first day given to `earn`. Give the days in order.
 */
export function followUpkeep(start: number, rules: FadeRules) {
  let total = start;
  let best = start;
  /** The day it's on, which begins with `idleDays` full days gone since the last practice. */
  let day = rules.startsOn;
  let idleDays = 0;
  /** Practiced on that day, or its days start there. */
  let counted = true;
  let lostSincePractice = false;

  const inSlotAtStart = (date: GameDate) =>
    rules.stays === null || rules.stays.some((s) => s.from < date && (s.to === null || date <= s.to));

  function nextDay(from: GameDate): GameDate {
    let next = shiftGameDate(from, 1);
    while (rules.passedOver.includes(next)) next = shiftGameDate(next, 1);
    return next;
  }

  /** Moves on to the start of `date`, with every loss on the way. */
  function advance(date: GameDate): void {
    while (day !== null && day < date) {
      const next = nextDay(day);
      if (next > date) return;
      idleDays = counted ? 0 : idleDays + 1;
      if (counted) lostSincePractice = false;
      counted = rules.stays?.some((s) => s.from === next) ?? false;
      const late = idleDays - SKILL_UPKEEP.graceDays;
      const isDue = late >= 0 && late % SKILL_UPKEEP.everyDays === 0 && inSlotAtStart(next);
      if (isDue && (rules.settledThrough === null || day <= rules.settledThrough)) {
        total = afterLoss(total, best, rules);
        lostSincePractice = true;
      }
      day = next;
    }
  }

  return {
    advance,
    /** Adds what a day's log earned, and returns what that came to. */
    earn(date: GameDate, amount: number, practiced: boolean): number {
      advance(date);
      if (practiced && day !== null && date >= day) {
        counted = true;
        lostSincePractice = false;
      }
      const missing = best - total;
      const gain = missing > 0 ? recovered(amount, missing, rules.whole) : amount;
      // Exactly the best again, whatever the fractions added up to.
      const isBack = missing > 0 && amount * SKILL_UPKEEP.recoveryRate === missing;
      total = isBack ? best : total + gain;
      best = Math.max(best, total);
      return gain;
    },
    total: () => total,
    best: () => best,
    /** Where it stands on `today`. */
    on(today: GameDate): Upkeep {
      advance(today);
      const daysLeft = SKILL_UPKEEP.graceDays - idleDays;
      const isInSlot = rules.stays === null || rules.stays.some((s) => s.to === null);
      const warns =
        day !== null &&
        !counted &&
        !lostSincePractice &&
        isInSlot &&
        daysLeft <= SKILL_UPKEEP.warnDays &&
        afterLoss(total, best, rules) < total;
      return {
        total,
        best,
        fadesOn: warns ? shiftGameDate(today, Math.max(0, daysLeft)) : null,
        recovering: total < best && !lostSincePractice,
      };
    },
  };
}

/** What one log or check-in came to: where the skill stood before it, what it added and the total after. */
export type Gain = { before: { total: number; best: number }; added: number; total: number };

/** What one log or check-in earned for a skill. */
export type Earned = { id: string; gameDate: GameDate; amount: number; practiced: boolean };

/**
 * A skill's mastery with fading. `earnedTotal` is everything it ever earned, and `entries` what it
 * earned lately, in order: at least since the days started. `gains` is what each entry came to, once
 * doubled.
 */
export function masteryUpkeep(params: {
  earnedTotal: number;
  entries: readonly Earned[];
  /** Counts only its first `upTo` mastery XP: what a skill had earned when it left its slot. */
  upTo?: number;
  rules: FadeRules;
  /** Null stops at the last entry, for a total by date alone. */
  today: GameDate | null;
}): Upkeep & { gains: Map<string, Gain> } {
  const { earnedTotal, entries, rules } = params;
  const upTo = params.upTo ?? earnedTotal;
  let left = Math.max(0, earnedTotal - entries.reduce((sum, e) => sum + e.amount, 0));
  const before = Math.min(left, upTo);
  left = upTo - before;
  const mastery = followUpkeep(before, rules);
  const gains = new Map<string, Gain>();
  for (const { id, gameDate, amount, practiced } of entries) {
    const counts = Math.min(amount, left);
    left -= counts;
    mastery.advance(gameDate);
    const standing = { total: mastery.total(), best: mastery.best() };
    const added = mastery.earn(gameDate, counts, practiced);
    gains.set(id, { before: standing, added, total: mastery.total() });
  }
  const last = params.today ?? entries.at(-1)?.gameDate ?? rules.startsOn;
  const state = last === null ? { total: before, best: before, fadesOn: null, recovering: false } : mastery.on(last);
  return { ...state, gains };
}

/**
 * The same gains in the order they were logged, for what each log's card says it brought. They
 * differ only when a past day was added to: its logs count on that day, but the player already had
 * what the later days' logs earned.
 */
export function gainsAsLogged(
  entries: readonly { id: string; gameDate: GameDate; at: Date }[],
  gains: ReadonlyMap<string, Gain>,
): Map<string, Gain> {
  const added = (e: { id: string }) => gains.get(e.id)?.added ?? 0;
  return new Map(
    entries.flatMap((entry): [string, Gain][] => {
      const gain = gains.get(entry.id);
      if (!gain) return [];
      const shift = entries.reduce((sum, other) => {
        if (other.gameDate > entry.gameDate && other.at < entry.at) return sum + added(other);
        if (other.gameDate < entry.gameDate && other.at > entry.at) return sum - added(other);
        return sum;
      }, 0);
      const { total, best } = gain.before;
      return [[entry.id, { ...gain, before: { total: total + shift, best: best + shift }, total: gain.total + shift }]];
    }),
  );
}
