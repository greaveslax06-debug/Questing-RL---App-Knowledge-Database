import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/server/auth";
import { getIntake } from "@/server/services/intake";
import { CompleteCharacterScreen } from "../_components/CompleteCharacterScreen";
import { Page } from "../_components/ui";

// "Complete your character" (R5.1): the intake for characters made before it. Opened from
// the card on the character sheet, and saved through PATCH /api/character/intake.
export default function CompleteCharacterPage() {
  return (
    <Page>
      <Suspense fallback={<p className="py-12 text-center text-quiet">Preparing the scroll…</p>}>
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
  const intake = await getIntake(userId, new Date());
  if (!intake) redirect("/create");
  // Answered already: changes are made on the Settings screen.
  if (intake.complete) redirect("/");
  return <CompleteCharacterScreen birthYears={intake.birthYears} />;
}
