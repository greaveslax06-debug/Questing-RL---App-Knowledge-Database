import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/server/auth";
import { hasCharacter } from "@/server/services/character";
import { LogScreen } from "../_components/LogScreen";

// The log screen (M4): pick an activity, enter an amount, see and correct today's logs.
// Everything goes through /api/logs and /api/activities.
export default function LogPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="py-12 text-center opacity-60">Opening your quest journal…</p>}>
        <Gate />
      </Suspense>
    </main>
  );
}

async function Gate() {
  await connection();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/");
  if (!(await hasCharacter(userId))) redirect("/create");
  return <LogScreen />;
}
