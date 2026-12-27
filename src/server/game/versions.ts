// An activity's Light, Moderate and Heavy versions. The player never sees them as tags
// (docs/ACTIVITY_CATALOG.md, Logging Flows): the amount picks the version, or the player says
// which action they did.

export type Intensity = "LIGHT" | "MODERATE" | "HEAVY";

/** Light to Heavy. */
export const INTENSITY_RANK: Record<Intensity, number> = { LIGHT: 0, MODERATE: 1, HEAVY: 2 };

/** What decides which version of an activity a log is. */
export type ActivityVersion = {
  code: string;
  intensity: Intensity;
  defaultAmount: number;
  versionsDifferBy: "AMOUNT" | "KIND";
};

/**
 * An activity's versions from Light to Heavy when the amount picks between them, or null when
 * the player has to say which one they did (docs/ACTIVITY_CATALOG.md, Logging Flows). The
 * amount picks when the versions add up (AMOUNT) and each one's default is above the one
 * before.
 */
export function versionsByAmount<T extends ActivityVersion>(versions: readonly T[]): T[] | null {
  const lightFirst = [...versions].sort((a, b) => INTENSITY_RANK[a.intensity] - INTENSITY_RANK[b.intensity]);
  const picks = lightFirst.every(
    (v, i) => v.versionsDifferBy === "AMOUNT" && (i === 0 || v.defaultAmount > lightFirst[i - 1].defaultAmount),
  );
  return picks && lightFirst.length > 1 ? lightFirst : null;
}

/**
 * The version a log is saved as. When the amount picks, it's the heaviest version whose
 * default was reached (Light below them all), whatever version was asked for (EX-ACT-004).
 * Otherwise it's the one the player chose.
 */
export function versionForAmount<T extends ActivityVersion>(chosen: T, versions: readonly T[], amount: number): T {
  const byAmount = versionsByAmount(versions);
  if (!byAmount) return chosen;
  return byAmount.filter((v) => v.defaultAmount <= amount).at(-1) ?? byAmount[0];
}

/**
 * The amount each version starts at, by code, for the log form to show the version as the
 * amount changes: 0 for Light, then each default. Null when the player has to say.
 */
export function versionStarts(versions: readonly ActivityVersion[]): Map<string, number> | null {
  const byAmount = versionsByAmount(versions);
  return byAmount && new Map(byAmount.map((v, i) => [v.code, i === 0 ? 0 : v.defaultAmount]));
}

/** The version after this one when the amount picks, or null. It limits the load (logLoad). */
export function nextVersion<T extends ActivityVersion>(code: string, versions: readonly T[]): T | null {
  const byAmount = versionsByAmount(versions);
  return byAmount?.[byAmount.findIndex((v) => v.code === code) + 1] ?? null;
}
