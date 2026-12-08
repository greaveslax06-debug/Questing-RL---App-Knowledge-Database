import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth, signIn, signOut } from "@/server/auth";
import { hasCharacter } from "@/server/services/character";
import { CharacterSheetView } from "./_components/CharacterSheetView";
import { GoogleSignInButton } from "./_components/GoogleSignInButton";
import { Button, Eyebrow, Notice, Panel } from "./_components/ui";

// Signed out: the sign-in screen. Signed in without a character: off to character
// creation. Otherwise: the character sheet, which loads from GET /api/character.
export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p className="py-12 text-center opacity-60">Opening the gates…</p>}>
        <Gate searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Gate({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  // Auth.js touches crypto before it reads cookies; mark this as request-time first.
  await connection();
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    const { error } = await searchParams;
    return <SignIn failed={error !== undefined} />;
  }

  if (!(await hasCharacter(userId))) redirect("/create");

  return (
    <>
      <CharacterSheetView />
      <form
        className="text-center"
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/" });
        }}
      >
        <Button type="submit" variant="quietLink" className="text-sm">
          Rest at the inn (sign out)
        </Button>
      </form>
    </>
  );
}

// The sign-in screen speaks of the adventure. Google appears only on Google's own button.
function SignIn({ failed }: { failed: boolean }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 py-12 text-center">
      <div className="flex flex-col items-center gap-2">
        <Eyebrow>A new legend awaits</Eyebrow>
        <h1 className="text-3xl font-bold">Questing RL</h1>
      </div>
      <p className="text-base opacity-80">
        Your real life is the game world. Every walk, study block and gym session moves your
        adventurer forward.
      </p>
      <Panel tone="accent" padding="lg" className="flex w-full flex-col items-center gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-bold">Begin your adventure</h2>
          <p className="text-sm opacity-80">
            New here? Your character awaits. Returning? Your quest log is right where you left it.
          </p>
        </div>
        {failed && (
          <Notice role="status">
            The gates didn&apos;t open that time, so nothing was saved. Try again whenever you&apos;re ready.
          </Notice>
        )}
        <form
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/" });
          }}
        >
          <GoogleSignInButton />
        </form>
      </Panel>
    </div>
  );
}
