import type { ApiError, SettingsResponse } from "@/lib/types";

export type SavedSetting = { ok: true; response: SettingsResponse } | { ok: false; message: string };

/** Saves one of the character's settings. Gives the updated character, or the message to show. */
export async function saveSetting(path: string, change: unknown): Promise<SavedSetting> {
  try {
    const res = await fetch(path, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(change),
    });
    const body = (await res.json().catch(() => null)) as SettingsResponse | ApiError | null;
    if (res.ok && body && "character" in body) return { ok: true, response: body };
    return { ok: false, message: body && "error" in body ? body.error.message : "That didn't save. Try again." };
  } catch {
    return { ok: false, message: "Couldn't reach the guild hall. Check your connection and try again." };
  }
}
