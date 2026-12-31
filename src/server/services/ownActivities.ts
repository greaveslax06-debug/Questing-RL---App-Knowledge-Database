import "server-only";
import type { Prisma, Skill } from "@prisma/client";
import { prisma } from "@/server/db";
import { OWN_ACTIVITIES } from "@/server/game/config";
import { isLoggableActivity } from "@/server/game/logging";
import {
  hasRoomForOwn,
  nameKey,
  nameProblem,
  planOwnActivity,
  renamedVersion,
  type OwnPlan,
} from "@/server/game/ownActivities";
import { canChangeInto, type Rng } from "@/server/game/quests";
import { listActivities } from "@/server/services/activities";
import { CATALOG_ONLY } from "@/server/services/catalog";
import { getCharacterSheet, type ServiceError } from "@/server/services/character";
import { AS_DEALT, endQuest } from "@/server/services/quests";
import { Refusal, TRANSACTION_OPTIONS, lockCharacter, refuse, type Tx } from "@/server/services/tx";
import { artOf } from "@/lib/activityArt";
import { activityBaseName } from "@/lib/format";
import type { OwnActivityInput } from "@/lib/ownActivities";
import type { GameEvent, OwnActivitiesResponse, OwnActivityChanged, OwnActivityCreated } from "@/lib/types";

// The activities a player creates (docs/ACTIVITY_CATALOG.md, Your Own Activities; R12.2 of
// docs/IMPLEMENTATION_SPEC.md). The app sends a name, what it's like or its skill, and how it compares. The
// rules in game/ownActivities.ts work out the rest from the catalog.
//
// Each one's versions are Activity rows of its own, so logs, quests, streaks and attributes treat it
// like any other. A new match, skill or difficulty makes new rows and retires the ones before, so a log
// keeps what it was worth. Every query is scoped to the player's own character.

/** Runs a change with the character locked, so two requests at once can't both take the last place or a name. */
async function runOwnAction<T>(action: (tx: Tx) => Promise<T>): Promise<{ ok: true; result: T } | ServiceError> {
  try {
    return { ok: true, result: await prisma.$transaction(action, TRANSACTION_OPTIONS) };
  } catch (error) {
    if (error instanceof Refusal) return error.error;
    throw error;
  }
}

/** The player's activities for the list in Settings, or null without a character. */
export async function listOwnActivities(userId: string): Promise<OwnActivitiesResponse | null> {
  const character = await prisma.character.findUnique({ where: { userId }, select: { id: true } });
  if (!character) return null;
  const own = await prisma.ownActivity.findMany({
    where: { characterId: character.id, deletedAt: null },
    orderBy: { nameKey: "asc" },
    include: {
      skill: { select: { name: true } },
      versions: { where: { active: true, intensity: "LIGHT" }, take: 1 },
    },
  });
  const likes = await prisma.activity.findMany({
    where: { ...CATALOG_ONLY, activityGroup: { in: own.flatMap((o) => o.likeGroup ?? []) }, intensity: "LIGHT" },
    select: { activityGroup: true, name: true },
  });
  return {
    max: OWN_ACTIVITIES.max,
    activities: own.map((o) => {
      const [light] = o.versions;
      const like = likes.find((a) => a.activityGroup === o.likeGroup);
      return {
        id: o.id,
        name: o.name,
        like: like ? { activityGroup: like.activityGroup, name: activityBaseName(like.name) } : null,
        difficulty: o.difficulty,
        skillId: o.skillId,
        skillName: o.skill.name,
        category: light.category,
        art: artOf(light),
        canBeQuest: canChangeInto(light),
      };
    }),
  };
}

/** Works out what the player's choices make, from the catalog (EX-ACT-007). */
async function planFrom(tx: Tx, input: OwnActivityInput): Promise<OwnPlan> {
  const like =
    input.like === undefined
      ? null
      : await tx.activity.findMany({ where: { ...CATALOG_ONLY, activityGroup: input.like, active: true } });
  if (like && (like.length === 0 || !isLoggableActivity(like[0].activityGroup))) {
    refuse(404, "ACTIVITY_NOT_FOUND", "That activity isn't in the catalog.");
  }
  const skillId = input.skillId ?? like![0].skillId;
  const skill: Skill | null = await tx.skill.findUnique({ where: { id: skillId } });
  if (!skill) refuse(404, "SKILL_NOT_FOUND", "That skill isn't in the catalog.");
  const result = planOwnActivity({
    name: input.name,
    like,
    difficulty: input.like === undefined ? "SAME" : input.difficulty,
    skill,
    skillActivities: await tx.activity.findMany({ where: { ...CATALOG_ONLY, skillId, active: true } }),
  });
  if (!result.ok) refuse(400, result.reason, "That skill doesn't fit this activity. Choose another.");
  return result.plan;
}

/** Refuses a name the player's other activities or the catalog have. */
async function checkName(tx: Tx, characterId: string, name: string, exceptId?: string) {
  const [own, catalog] = await Promise.all([
    tx.ownActivity.findMany({ where: { characterId, deletedAt: null, id: { not: exceptId } }, select: { name: true } }),
    tx.activity.findMany({ where: { active: true, ...CATALOG_ONLY }, select: { name: true } }),
  ]);
  const problem = nameProblem(name, { own: own.map((o) => o.name), catalog: catalog.map((a) => a.name) });
  if (problem === "TAKEN_BY_OWN") refuse(409, "NAME_TAKEN", "You already have an activity with that name.");
  if (problem === "IN_CATALOG") refuse(409, "NAME_TAKEN", "The catalog already has one with that name. Choose another.");
}

/** Saves the rows of one edition. */
async function saveVersions(tx: Tx, own: { id: string; edition: number }, plan: OwnPlan) {
  const originals = await tx.activity.findMany({
    where: { code: { in: plan.versions.flatMap((v) => v.copiedFrom ?? []) } },
    select: { code: true, effectRules: true },
  });
  const activityGroup = `OWN_${own.id.toUpperCase()}_${own.edition}`;
  await tx.activity.createMany({
    data: plan.versions.map(({ copiedFrom, ...version }) => ({
      ...version,
      category: version.category as Prisma.ActivityCreateManyInput["category"],
      unit: version.unit as Prisma.ActivityCreateManyInput["unit"],
      code: `${activityGroup}_${version.intensity[0]}`,
      activityGroup,
      aliases: [],
      // No quest types, so no card is ever dealt for it, and it's never an Elite quest.
      questKinds: [],
      versionsDifferBy: "AMOUNT" as const,
      effectRules: (originals.find((o) => o.code === copiedFrom)?.effectRules ?? []) as Prisma.InputJsonValue,
      ownActivityId: own.id,
      likeGroup: plan.likeGroup,
    })),
  });
  return activityGroup;
}

/** Creates an activity, and answers with the catalog that has it. */
export async function createOwnActivity(
  userId: string,
  input: OwnActivityInput,
  now: Date,
): Promise<{ ok: true; response: OwnActivityCreated } | ServiceError> {
  const created = await runOwnAction(async (tx) => {
    const { id: characterId } = await lockCharacter(tx, userId);
    if (!hasRoomForOwn(await tx.ownActivity.count({ where: { characterId, deletedAt: null } }))) {
      refuse(409, "OWN_ACTIVITIES_FULL", `You have ${OWN_ACTIVITIES.max} activities of your own. Delete one in Settings to make room.`);
    }
    await checkName(tx, characterId, input.name);
    const plan = await planFrom(tx, input);
    const { likeGroup, difficulty, skillId } = plan;
    const own = await tx.ownActivity.create({
      data: { characterId, name: input.name, nameKey: nameKey(input.name), likeGroup, difficulty, skillId, createdAt: now },
    });
    return saveVersions(tx, own, plan);
  });
  if (!created.ok) return created;
  return { ok: true, response: { catalog: await listActivities(userId, now), activityGroup: created.result } };
}

/** The player's own activity, or "not found": someone else's, or one that's gone. */
async function ownActivity(tx: Tx, characterId: string, id: string) {
  const own = await tx.ownActivity.findFirst({
    where: { id, characterId, deletedAt: null },
    include: { versions: { where: { active: true } } },
  });
  if (!own) refuse(404, "ACTIVITY_NOT_FOUND", "That activity isn't in your list any more.");
  return own;
}

/** Clears the unpicked cards that ask for it. Cards for other quests go back to what they were dealt as. */
async function clearCards(tx: Tx, characterId: string, ownActivityId: string, now: Date) {
  await tx.questOffer.updateMany({
    where: { characterId, status: "OPEN", sourceOwnActivityId: ownActivityId },
    data: { status: "CLOSED", openSlotKey: null, closedAt: now },
  });
  await tx.questCard.updateMany({
    where: { active: true, offer: { characterId, status: "OPEN" }, changedActivity: { ownActivityId } },
    data: AS_DEALT,
  });
}

type Character = Awaited<ReturnType<typeof lockCharacter>>;

/** Drops the active quests for it, once the player has seen the warning. */
async function dropQuests(
  tx: Tx,
  character: Character,
  own: { id: string; name: string },
  { confirmed, now, rng }: { confirmed: boolean; now: Date; rng: Rng },
) {
  const quests = await tx.quest.findMany({
    where: { characterId: character.id, status: "ACTIVE", objectives: { some: { activity: { ownActivityId: own.id } } } },
    select: { id: true, kind: true, slotIndex: true },
  });
  if (quests.length > 0 && !confirmed) refuse(409, "OWN_QUEST_WARNING", `This drops your ${own.name} quest and its progress.`);
  for (const quest of quests) await endQuest(tx, character, quest, "DROPPED", now, rng);
}

async function changed(userId: string, now: Date): Promise<OwnActivityChanged> {
  const events: GameEvent[] = [];
  const character = await getCharacterSheet(userId, now, events);
  const own = await listOwnActivities(userId);
  if (!character || !own) throw new Error("Character missing after changing an activity");
  return { character, events, own };
}

type Changed = { ok: true; response: OwnActivityChanged } | ServiceError;

/**
 * Renames an activity, or changes what it's like, its skill or its difficulty. The new name shows
 * everywhere. Anything else counts for later logs only, so it gets new rows. A quest for it goes on
 * with those, unless it counts in another unit now, or can't be a quest: then it's dropped, after a warning.
 */
export async function changeOwnActivity(
  userId: string,
  id: string,
  input: OwnActivityInput,
  confirmed: boolean,
  now: Date,
  rng: Rng,
): Promise<Changed> {
  const result = await runOwnAction(async (tx) => {
    const character = await lockCharacter(tx, userId);
    const own = await ownActivity(tx, character.id, id);
    if (input.name !== own.name) {
      await checkName(tx, character.id, input.name, own.id);
      await tx.ownActivity.update({ where: { id }, data: { name: input.name, nameKey: nameKey(input.name) } });
      for (const v of await tx.activity.findMany({ where: { ownActivityId: id }, select: { id: true, name: true } })) {
        await tx.activity.update({ where: { id: v.id }, data: { name: renamedVersion(v.name, input.name) } });
      }
    }
    const plan = await planFrom(tx, input);
    const { likeGroup, difficulty, skillId } = plan;
    if (likeGroup === own.likeGroup && difficulty === own.difficulty && skillId === own.skillId) return;

    const edition = own.edition + 1;
    await tx.activity.updateMany({ where: { ownActivityId: id }, data: { active: false } });
    await tx.ownActivity.update({ where: { id }, data: { likeGroup, difficulty, skillId, edition } });
    const activityGroup = await saveVersions(tx, { id, edition }, plan);
    await clearCards(tx, character.id, id, now);
    const versions = await tx.activity.findMany({ where: { activityGroup } });
    if (versions[0].unit !== own.versions[0].unit || !canChangeInto(versions[0])) {
      await dropQuests(tx, character, { id, name: input.name }, { confirmed, now, rng });
      return;
    }
    // Its quests keep their target and their progress. Turn in opens the form for how it is now.
    for (const { id: activityId, intensity } of versions) {
      await tx.questObjective.updateMany({
        where: { activity: { ownActivityId: id, intensity, active: false }, quest: { status: { in: ["ACTIVE", "COMPLETED"] } } },
        data: { activityId },
      });
    }
  });
  return result.ok ? { ok: true, response: await changed(userId, now) } : result;
}

/**
 * Deletes an activity: it's hidden and frees its place and its name. Its logs and their XP stay. A
 * quest for it is dropped, after a warning.
 */
export async function deleteOwnActivity(
  userId: string,
  id: string,
  confirmed: boolean,
  now: Date,
  rng: Rng,
): Promise<Changed> {
  const result = await runOwnAction(async (tx) => {
    const character = await lockCharacter(tx, userId);
    const own = await ownActivity(tx, character.id, id);
    await tx.activity.updateMany({ where: { ownActivityId: id }, data: { active: false } });
    await tx.ownActivity.update({ where: { id }, data: { deletedAt: now, nameKey: null } });
    await clearCards(tx, character.id, id, now);
    await dropQuests(tx, character, own, { confirmed, now, rng });
  });
  return result.ok ? { ok: true, response: await changed(userId, now) } : result;
}
