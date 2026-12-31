import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseActivities } from "../server/catalog/catalog";
import { parseCsv } from "../server/catalog/csv";
import { versionStarts } from "../server/game/versions";
import { artOf } from "./activityArt";
import type { ActivityOption } from "./types";

/** The real catalog as the app gets it, for tests: active activities, Light to Heavy. */
export function catalogOptions(): ActivityOption[] {
  const csv = readFileSync(join(process.cwd(), "prisma", "data", "activities.csv"), "utf8");
  const rows = parseActivities(parseCsv(csv)).filter((a) => a.active);
  return rows.map((a) => ({
    ...a,
    skillId: a.skillName,
    startsAt: versionStarts(rows.filter((v) => v.activityGroup === a.activityGroup))?.get(a.code) ?? null,
    loggable: true,
    canBeQuest: true,
    elite: null,
    own: false,
    art: artOf({ ...a, likeGroup: null }),
  }));
}
