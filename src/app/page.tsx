import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth, signIn, signOut } from "@/server/auth";
import { hasCharacter } from "@/server/services/character";
import { CharacterSheetView } from "./_components/CharacterSheetView";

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
        <button type="submit" className="text-sm underline opacity-70 hover:opacity-100">
          Rest at the inn (sign out)
        </button>
      </form>
    </>
  );
}

function SignIn({ failed }: { failed: boolean }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 py-12 text-center">
      <h1 className="text-3xl font-bold">Questing RL</h1>
      <p className="text-base opacity-80">
        Your real life is the game world. Every walk, study block and gym session moves your
        adventurer forward.
      </p>
      {failed && (
        <p role="status" className="rounded-lg border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm">
          The sign-in didn&apos;t go through, so nothing was saved. Try again whenever you&apos;re ready.
        </p>
      )}
      <form
        action={async () => {
          "use server";
          await signIn("google", { redirectTo: "/" });
        }}
      >
        <button type="submit" className="rounded-lg bg-foreground px-5 py-3 font-semibold text-background">
          Begin your adventure with Google
        </button>
      </form>
    </div>
  );
}
