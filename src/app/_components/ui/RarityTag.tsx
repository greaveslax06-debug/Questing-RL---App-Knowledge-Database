import { RARITY_LABELS } from "@/lib/quests";
import type { QuestRarity } from "@/lib/types";
import { cx } from "./cx";

/** A rarity's color for text: grey, green, blue or purple (docs/LEVEL_UNLOCKS.md, Quest Upgrades). */
export const RARITY_TEXT: Record<QuestRarity, string> = {
  COMMON: "text-rarity-common",
  UNCOMMON: "text-rarity-uncommon",
  RARE: "text-rarity-rare",
  EPIC: "text-rarity-epic",
};

/** A quest's rarity by name, in its color. The colors mean other things too, so the name always shows. */
export function RarityTag({ rarity }: { rarity: QuestRarity }) {
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center rounded-md border border-current px-1.5 text-sm font-semibold",
        RARITY_TEXT[rarity],
      )}
    >
      {RARITY_LABELS[rarity]}
    </span>
  );
}
