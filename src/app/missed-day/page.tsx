import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/server/auth";
import { hasCharacter } from "@/server/services/character";
import { MissedDayScreen } from "../_components/MissedDayScreen";

// Missed Day Entry (R4.4): pick a day the server lists, add what happened, save it all at
// once. Everything goes through /api/missed-days and /api/activities.
export default function MissedDayPage({ searchParams }: { searchParams: Promise<{ from?: string | string[] }> }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="py-12 text-center opacity-60">Turning back the pages…</p>}>
        <Gate searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Gate({ searchParams }: { searchParams: Promise<{ from?: string | string[] }> }) {
  await connection();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/");
  if (!(await hasCharacter(userId))) redirect("/create");
  return <MissedDayScreen fromEndDay={(await searchParams).from === "end-day"} />;
}
