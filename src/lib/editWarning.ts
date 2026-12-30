import { activityBaseName, formatWeekday } from "./format";
import type { EditWarningDetails } from "./types";

const listOf = (parts: string[]) => new Intl.ListFormat("en", { type: "conjunction" }).format(parts);

/** Names everything an edit takes back, with its XP. The character level never drops. */
export function warningText({ quests, lowered, achievements, skills, streaks }: EditWarningDetails): string {
  const questName = (name: string) => `your ${activityBaseName(name)} quest`;
  const parts = [
    ...quests.map((q) => `undo ${questName(q.activityName)} and take back its ${q.xpTakenBack} XP`),
    ...lowered.map((q) => `lower what ${questName(q.activityName)} paid by ${q.xpTakenBack} XP`),
    ...achievements.map(
      (a) => `take back the ${a.title} achievement${a.xpTakenBack > 0 ? ` and its ${a.xpTakenBack} XP` : ""}`,
    ),
    ...skills.map((s) =>
      s.to === 0 ? `take ${s.skillName} back to not started` : `take ${s.skillName} from Mastery ${s.from} to Mastery ${s.to}`,
    ),
  ];
  const lines = parts.length > 0 ? [`This will ${listOf(parts)}.`] : [];
  for (const s of streaks) {
    if (s.graceFor) lines.push(`This will use one of Ilyra's Grace for ${formatWeekday(s.graceFor)}.`);
    if (s.to < s.from) {
      lines.push(`This will take ${s.name ?? "your streak"} from ${s.from} ${s.unit}${s.from === 1 ? "" : "s"} to ${s.to}.`);
    }
  }
  for (const q of quests) {
    if (q.outcome === "RETURNS") continue;
    const why = q.outcome === "TIME_UP" ? "its time is up" : "its slot holds a new quest";
    lines.push(`The ${activityBaseName(q.activityName)} quest will close, because ${why}.`);
  }
  if (parts.length > 0) {
    // A quest that only pays less stays completed, and one whose time is up is over.
    const again = parts.length > lowered.length && quests.every((q) => q.outcome !== "TIME_UP");
    lines.push(again ? "Your level stays, and you can earn it all again." : "Your level stays.");
  }
  return [...lines, "Save anyway?"].join(" ");
}
