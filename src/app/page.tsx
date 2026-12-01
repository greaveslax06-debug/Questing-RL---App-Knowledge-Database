import { Suspense } from "react";
import { connection } from "next/server";
import { auth, signIn, signOut } from "@/server/auth";

// Milestone 0 landing page: proves Google sign-in and sign-out work.
// Character creation and the character sheet replace this in later milestones.
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 px-4 py-12 text-center">
      <h1 className="text-3xl font-bold">Questing RL</h1>
      <p className="text-base opacity-80">
        Your real life is the game world. Every walk, study block and gym session
        moves your adventurer forward.
      </p>
      <Suspense fallback={<p className="opacity-60">Opening the gates…</p>}>
        <AccountPanel />
      </Suspense>
    </main>
  );
}

// Reads the session, so it streams in behind the Suspense boundary.
async function AccountPanel() {
  // Auth.js touches crypto before it reads cookies; mark this as request-time first.
  await connection();
  const session = await auth();

  if (!session?.user) {
    return (
      <form
        action={async () => {
          "use server";
          await signIn("google");
        }}
      >
        <button
          type="submit"
          className="rounded-lg bg-foreground px-5 py-3 font-semibold text-background"
        >
          Begin your adventure with Google
        </button>
      </form>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <p>
        Welcome back, <span className="font-semibold">{session.user.name ?? "adventurer"}</span>.
      </p>
      <form
        action={async () => {
          "use server";
          await signOut();
        }}
      >
        <button
          type="submit"
          className="rounded-lg border border-current px-5 py-3 font-semibold"
        >
          Rest at the inn (sign out)
        </button>
      </form>
    </div>
  );
}
