import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/server/auth";
import { hasCharacter } from "@/server/services/character";
import { LogScreen } from "../_components/LogScreen";
import { Page } from "../_components/ui";

// The log screen (M4): pick an activity, enter an amount, see and correct today's logs.
// Everything goes through /api/logs and /api/activities.
export default function LogPage() {
  return (
    <Page>
      <Suspense fallback={<p className="py-12 text-center text-quiet">Opening your quest journal…</p>}>
        <Gate />
      </Suspense>
    </Page>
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
