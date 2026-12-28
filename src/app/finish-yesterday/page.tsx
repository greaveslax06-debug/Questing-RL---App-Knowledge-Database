import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/server/auth";
import { hasCharacter } from "@/server/services/character";
import { FinishYesterdayScreen } from "../_components/FinishYesterdayScreen";

// Finishing yesterday's logout (R9.2): the recap, what to add, a review and the close. Everything
// goes through /api/day/yesterday and /api/activities.
export default function FinishYesterdayPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="py-12 text-center text-quiet">Turning back the page…</p>}>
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
  return <FinishYesterdayScreen />;
}
