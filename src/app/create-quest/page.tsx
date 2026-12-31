import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/server/auth";
import { hasCharacter } from "@/server/services/character";
import { CreateQuestScreen } from "../_components/CreateQuestScreen";
import { Page } from "../_components/ui";

// Create a quest from an attribute or a skill tapped on the character sheet. The cards come
// from POST /api/quests/create.
export default function CreateQuestPage() {
  return (
    <Page>
      <Suspense fallback={<p className="py-12 text-center text-quiet">Shuffling the quest cards…</p>}>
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
  return <CreateQuestScreen />;
}
