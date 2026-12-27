import { RARITY_LABELS } from "@/lib/quests";
import type { QuestRarity } from "@/lib/types";
import { cx } from "./cx";

const FILLS: Record<QuestRarity, string> = {
  COMMON: "bg-rarity-common",
  UNCOMMON: "bg-rarity-uncommon",
  RARE: "bg-rarity-rare",
  EPIC: "bg-rarity-epic",
};

/** A quest's rarity, in its color: grey, green, blue or purple (docs/LEVEL_UNLOCKS.md, Quest Upgrades). */
export function RarityTag({ rarity }: { rarity: QuestRarity }) {
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-bold uppercase tracking-widest text-background",
        FILLS[rarity],
      )}
    >
      {RARITY_LABELS[rarity]}
    </span>
  );
}
