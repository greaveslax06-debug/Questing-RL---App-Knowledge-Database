import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/server/auth";
import { hasCharacter } from "@/server/services/character";
import { EndDayScreen } from "../_components/EndDayScreen";
import { Loading, Page } from "../_components/ui";

// End the day (R4.3): the logout log and the close. Everything goes through /api/logs,
// /api/activities and /api/day/end.
export default function EndDayPage() {
  return (
    <Page>
      <Suspense fallback={<Loading>Lighting the evening lantern…</Loading>}>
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
  return <EndDayScreen />;
}
