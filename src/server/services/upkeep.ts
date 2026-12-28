import "server-only";
import { SKILL_UPKEEP, SLEEP_CHECK_IN } from "@/server/game/config";
import { shiftGameDate, type GameDate } from "@/server/game/gameDay";
import { waitingFor } from "@/server/game/streaks";
import { gainsAsLogged, masteryUpkeep, type Earned, type FadeRules, type Gain, type Upkeep } from "@/server/game/upkeep";
import { DAY_CLOCK_SELECT, dayState, gameDateFromDb, gameDateToDb, pastDays } from "@/server/services/day";
import type { Tx } from "@/server/services/tx";
import type { UpkeepView } from "@/lib/types";

// Skill upkeep (docs/LEVEL_UNLOCKS.md, R10.4 of docs/IMPLEMENTATION_SPEC.md). CharacterSkill.totalXp is
// what a skill's logs earned, before any fading or doubling. What it stands at is worked out here
// from its logs, its Sleep check-ins and the days it was in a slot. Attributes do the same from
// their saved credit (services/attributes.ts).

type Db = Pick<Tx, "activityLog" | "character" | "characterSkill" | "sleepCheckIn">;

export type SkillMastery = Upkeep & {
  /** When it was first trained, or null. */
  firstLoggedAt: Date | null;
  /** What each log since fading began, or since `gainsFrom`, came to, doubling included. */
  gains: ReadonlyMap<string, Gain>;
  /** What it had when it left its slot, or null while it's in one or never was. */
  whenItLeft: { total: number; best: number } | null;
};

export type Mastery = {
  /** The last day that's settled, and today: pass both on to work the same moment out again. */
  settledThrough: GameDate | null;
  today: GameDate | null;
  of: (skillId: string) => SkillMastery;
};

const NOT_TRAINED: SkillMastery = {
  total: 0,
  best: 0,
  fadesOn: null,
  recovering: false,
  firstLoggedAt: null,
  gains: new Map(),
  whenItLeft: null,
};

/**
 * Every skill's mastery XP at one moment. With no moment it's by date alone, through the last log:
 * enough for a skill's best, which waiting losses can't change. `gainsFrom` also gives what each log
 * from that date on came to, before fading began.
 */
export async function loadMastery(
  db: Db,
  characterId: string,
  at: { settledThrough: GameDate | null; today: GameDate | null } = { settledThrough: null, today: null },
  gainsFrom: GameDate | null = null,
): Promise<Mastery> {
  const { upkeepStartsOn, passedOver, skills, skillStays } = await db.character.findUniqueOrThrow({
    where: { id: characterId },
    select: {
      upkeepStartsOn: true,
      passedOver: { select: { gameDate: true } },
      skillStays: true,
      skills: { select: { skillId: true, totalXp: true, xpWhenItLeft: true, firstLoggedAt: true, skill: { select: { name: true } } } },
    },
  });
  const entries = new Map<string, (Earned & { at: Date })[]>();
  const add = (skillId: string, entry: Earned & { at: Date }) =>
    entries.set(skillId, [...(entries.get(skillId) ?? []), entry]);
  const from = [upkeepStartsOn && gameDateFromDb(upkeepStartsOn), gainsFrom].flatMap((d) => d ?? []).sort().at(0);
  if (from !== undefined) {
    const since = { characterId, gameDate: { gte: gameDateToDb(from) } };
    // Logs made since then for an earlier day too, such as a filled-in one. The day before covers every time zone.
    const madeSince = gainsFrom && { loggedAt: { gte: gameDateToDb(shiftGameDate(gainsFrom, -1)) } };
    const [logs, checkIns] = await Promise.all([
      db.activityLog.findMany({
        where: madeSince ? { characterId, deletedAt: null, OR: [{ gameDate: since.gameDate }, madeSince] } : { ...since, deletedAt: null },
        select: { id: true, gameDate: true, loggedAt: true, skillXpAwarded: true, activity: { select: { skillId: true } } },
      }),
      db.sleepCheckIn.findMany({ where: since }),
    ]);
    for (const l of logs) {
      add(l.activity.skillId, {
        id: l.id,
        gameDate: gameDateFromDb(l.gameDate),
        amount: l.skillXpAwarded,
        practiced: true,
        at: l.loggedAt,
      });
    }
    const sleep = skills.find((s) => s.skill.name === SLEEP_CHECK_IN.skillName);
    for (const c of sleep ? checkIns : []) {
      const gameDate = gameDateFromDb(c.gameDate);
      // A Rough night pays nothing and isn't practice.
      add(sleep!.skillId, { id: `sleep ${gameDate}`, gameDate, amount: c.masteryXp, practiced: c.masteryXp > 0, at: c.checkedInAt });
    }
  }

  const bySkill = new Map(
    skills.map(({ skillId, totalXp, xpWhenItLeft, firstLoggedAt }): [string, SkillMastery] => {
      const rules: FadeRules = {
        startsOn: upkeepStartsOn && gameDateFromDb(upkeepStartsOn),
        passedOver: passedOver.map((p) => gameDateFromDb(p.gameDate)),
        stays: skillStays
          .filter((s) => s.skillId === skillId)
          .map((s) => ({ from: gameDateFromDb(s.fromDate), to: s.toDate && gameDateFromDb(s.toDate) })),
        lossPercent: SKILL_UPKEEP.lossPercent,
        whole: true,
        settledThrough: at.settledThrough,
      };
      const inOrder = (entries.get(skillId) ?? []).sort(
        (a, b) => a.gameDate.localeCompare(b.gameDate) || a.at.getTime() - b.at.getTime() || (a.id < b.id ? -1 : 1),
      );
      const params = { earnedTotal: totalXp, entries: inOrder, rules, today: at.today };
      const left = xpWhenItLeft === null ? null : masteryUpkeep({ ...params, upTo: xpWhenItLeft });
      const mastery = masteryUpkeep(params);
      const gains = gainsFrom === null ? mastery.gains : gainsAsLogged(inOrder, mastery.gains);
      return [skillId, { ...mastery, gains, firstLoggedAt, whenItLeft: left && { total: left.total, best: left.best } }];
    }),
  );
  return { ...at, of: (skillId) => bySkill.get(skillId) ?? NOT_TRAINED };
}

/**
 * The last day whose losses the player has seen, and today. A loss waits until the day before it has
 * closed, and until the question about finishing that day is answered, like streak news.
 */
export async function upkeepMoment(
  db: Pick<Tx, "character">,
  characterId: string,
  now: Date,
): Promise<{ settledThrough: GameDate; today: GameDate }> {
  const [clock, { askAbout }] = await Promise.all([
    db.character.findUniqueOrThrow({ where: { id: characterId }, select: DAY_CLOCK_SELECT }),
    pastDays(db, characterId, now),
  ]);
  const { gameDate, closedThrough } = waitingFor(dayState(clock, now), askAbout);
  return { settledThrough: closedThrough, today: gameDate };
}

/** Every skill's mastery XP as the player sees it now. See `loadMastery` for `gainsFrom`. */
export async function masteryNow(db: Db, characterId: string, now: Date, gainsFrom: GameDate | null = null): Promise<Mastery> {
  return loadMastery(db, characterId, await upkeepMoment(db, characterId, now), gainsFrom);
}

/** Notes a skill put in a slot on a game date: its days without practice start there. */
export async function startStay(tx: Tx, params: { characterId: string; skillId: string; gameDate: Date }): Promise<void> {
  const { characterId, skillId, gameDate } = params;
  await tx.skillStay.create({ data: { characterId, skillId, fromDate: gameDate } });
}

/** Notes a skill taken out of its slot. It doesn't fade until it's back in one. */
export async function endStay(tx: Tx, params: { characterId: string; skillId: string; gameDate: Date }): Promise<void> {
  const { characterId, skillId, gameDate } = params;
  await tx.skillStay.updateMany({ where: { characterId, skillId, toDate: null }, data: { toDate: gameDate } });
}

/** Starts a character's days at Level 13, once. */
export async function startUpkeep(db: Pick<Tx, "character">, characterId: string, today: GameDate): Promise<void> {
  await db.character.updateMany({
    where: { id: characterId, upkeepStartsOn: null },
    data: { upkeepStartsOn: gameDateToDb(today) },
  });
}

/** What a skill or attribute says about fading, or null when there's nothing to say. */
export function upkeepView(state: Upkeep, levelOf: (total: number) => number): UpkeepView | null {
  const faded = state.total < state.best ? { bestLevel: levelOf(state.best), recovering: state.recovering } : null;
  return state.fadesOn === null && faded === null ? null : { fadesOn: state.fadesOn, faded };
}
