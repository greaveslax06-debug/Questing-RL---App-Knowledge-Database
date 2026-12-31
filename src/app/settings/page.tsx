import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth, signOut } from "@/server/auth";
import { hasCharacter } from "@/server/services/character";
import { SettingsScreen } from "../_components/SettingsScreen";
import { Button, Card, Page } from "../_components/ui";

// Settings: Your day, Your answers and the account. Changes go through
// PATCH /api/character/settings and PATCH /api/character/intake.
export default function SettingsPage() {
  return (
    <Page className="gap-3">
      <h1 className="text-4xl font-bold">Settings</h1>
      <Suspense fallback={<p className="py-12 text-center text-quiet">Finding your settings…</p>}>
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
  return (
    <>
      <SettingsScreen />
      <Account />
    </>
  );
}

function Account() {
  return (
    <Card className="flex flex-col gap-3 text-sm">
      <h2 className="text-xl font-semibold">Your account</h2>
      <p className="text-quiet">Signed in with Google.</p>
      <form
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/" });
        }}
      >
        <Button type="submit" variant="secondary" size="sm">
          Rest at the inn (sign out)
        </Button>
      </form>
    </Card>
  );
}
