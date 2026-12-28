import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/server/auth";
import { hasCharacter } from "@/server/services/character";
import { CodexScreen } from "../_components/CodexScreen";

// Loremancer Kren's Codex (R10.5): the entries the character's level has opened.
export default function CodexPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 py-8">
      <h1 className="text-2xl font-bold">Kren&apos;s Codex</h1>
      <Suspense fallback={<p className="py-12 text-center opacity-60">Opening the Codex…</p>}>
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
  return <CodexScreen />;
}
