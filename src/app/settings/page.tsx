import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth, signOut } from "@/server/auth";
import { hasCharacter } from "@/server/services/character";
import { SettingsScreen } from "../_components/SettingsScreen";
import { Button, Card } from "../_components/ui";

// Settings: Your day, Your answers and the account. Changes go through
// PATCH /api/character/settings and PATCH /api/character/intake.
export default function SettingsPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 py-8">
      <h1 className="text-4xl font-bold">Settings</h1>
      <Suspense fallback={<p className="py-12 text-center text-quiet">Finding your settings…</p>}>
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
      <p className="text-quiet">
        You&apos;re signed in with Google. Your character and quests will be here when you return.
      </p>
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
