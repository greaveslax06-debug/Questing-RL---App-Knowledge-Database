import Link from "next/link";
import { createQuestHref } from "@/lib/quests";
import type { QuestKind } from "@/lib/types";
import { buttonClass } from "./ui";

/**
 * "Create a quest for ..." under an open attribute or skill, with a choice when a Standard and an
 * Elite slot are both open. Nothing with no kind to create: below Level 2, or Camping without an
 * open Elite slot. `short` leaves the name to screen readers, where a row already shows it.
 */
export function CreateQuestLinks(props: {
  source: { kind: "ATTRIBUTE" | "SKILL"; id: string; name: string };
  createKinds: readonly QuestKind[];
  short?: boolean;
}) {
  const { source, createKinds } = props;
  if (createKinds.length === 0) return null;
  if (createKinds.length === 1) {
    const what = createKinds[0] === "ELITE" ? "Create an Elite quest" : "Create a quest";
    return (
      <Link
        href={createQuestHref(source, createKinds[0])}
        aria-label={`${what} for ${source.name}`}
        className={buttonClass("primary", "md", "block text-center")}
      >
        {props.short ? what : `${what} for ${source.name}`}
      </Link>
    );
  }
  return (
    <div role="group" aria-label={`Create a quest for ${source.name}`} className="flex flex-col gap-2">
      <p className="text-sm font-semibold">Create a quest for {source.name}</p>
      <div className="grid grid-cols-2 gap-2">
        {createKinds.map((kind) => (
          <Link key={kind} href={createQuestHref(source, kind)} className={buttonClass("primary", "md", "block text-center")}>
            {kind === "ELITE" ? "Elite quest" : "Standard quest"}
          </Link>
        ))}
      </div>
    </div>
  );
}
