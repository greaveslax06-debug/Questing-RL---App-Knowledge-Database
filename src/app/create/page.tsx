import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/server/auth";
import { hasCharacter } from "@/server/services/character";
import { birthYearsForCreation } from "@/server/services/intake";
import { CreateCharacterForm } from "../_components/CreateCharacterForm";

// Character creation (docs/CHARACTER_CREATION.md): name, the intake, starter skills, time
// zone and sleep schedule. Saving goes through POST /api/character.
export default function CreatePage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="py-12 text-center opacity-60">Preparing the scroll…</p>}>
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
  if (await hasCharacter(userId)) redirect("/");
  return <CreateCharacterForm birthYears={birthYearsForCreation(new Date())} />;
}
