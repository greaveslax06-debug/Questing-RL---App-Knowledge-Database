import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/server/auth";
import { hasCharacter } from "@/server/services/character";
import { HallScreen } from "../_components/HallScreen";
import { Loading, Page } from "../_components/ui";

// The guild hall (R13.6), visited from the Achievements tab. Everything in it comes from /api/hall.
export default function HallPage() {
  return (
    <Page>
      <Suspense fallback={<Loading>Entering the guild hall…</Loading>}>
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
  return <HallScreen />;
}
