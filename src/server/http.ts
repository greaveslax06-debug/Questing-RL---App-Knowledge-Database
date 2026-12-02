import "server-only";
import type { z } from "zod";
import { auth } from "@/server/auth";
import type { ApiError } from "@/lib/types";

// Helpers that keep route handlers thin: session check, input parsing, error JSON.

export function jsonError(status: number, code: string, message: string, details?: unknown) {
  const error = details === undefined ? { code, message } : { code, message, details };
  return Response.json({ error } satisfies ApiError, { status });
}

/** The signed-in user's id, or null. */
export async function sessionUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

export function unauthorized() {
  return jsonError(401, "UNAUTHORIZED", "Sign in to continue your adventure.");
}

/** Parses a JSON body with a Zod schema. Returns the data, or an error Response. */
export async function parseBody<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<{ ok: true; data: z.infer<T> } | { ok: false; response: Response }> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { ok: false, response: jsonError(400, "INVALID_JSON", "The request body isn't valid JSON.") };
  }
  const result = schema.safeParse(body);
  if (!result.success) {
    const message = result.error.issues[0]?.message ?? "Some details need another look.";
    return { ok: false, response: jsonError(400, "INVALID_INPUT", message) };
  }
  return { ok: true, data: result.data };
}
