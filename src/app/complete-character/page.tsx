import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/server/auth";
import { getIntake } from "@/server/services/intake";
import { CompleteCharacterScreen } from "../_components/CompleteCharacterScreen";

// "Complete your character" (R5.1): the intake for characters made before it. Opened from
// the card on the character sheet, and saved through PATCH /api/character/intake.
export default function CompleteCharacterPage() {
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
  const intake = await getIntake(userId, new Date());
  if (!intake) redirect("/create");
  // Answered already: changes are made on the Settings screen.
  if (intake.complete) redirect("/");
  return <CompleteCharacterScreen birthYears={intake.birthYears} />;
}
