import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/server/auth";
import { hasCharacter } from "@/server/services/character";
import { QuestLogScreen } from "../_components/QuestLogScreen";
import { Page } from "../_components/ui";

// The quest log: choose quests, turn them in and see the completed ones. It loads from
// GET /api/character; picks and rerolls go through /api/offers.
export default function QuestsPage() {
  return (
    <Page>
      <Suspense fallback={<p className="py-12 text-center text-quiet">Unrolling your quest log…</p>}>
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
  return <QuestLogScreen />;
}
