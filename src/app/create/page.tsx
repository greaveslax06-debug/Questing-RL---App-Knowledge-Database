import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/server/auth";
import { hasCharacter } from "@/server/services/character";
import { birthYearsForCreation } from "@/server/services/intake";
import { CreateCharacterForm } from "../_components/CreateCharacterForm";
import { Loading, Page } from "../_components/ui";

// Character creation (docs/CHARACTER_CREATION.md): name, the intake, starter skills, time
// zone and sleep schedule. Saving goes through POST /api/character.
export default function CreatePage() {
  return (
    <Page>
      <Suspense fallback={<Loading>Preparing the scroll…</Loading>}>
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
  if (await hasCharacter(userId)) redirect("/");
  return <CreateCharacterForm birthYears={birthYearsForCreation(new Date())} />;
}
