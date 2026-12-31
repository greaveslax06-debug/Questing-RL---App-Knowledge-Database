import { activityIconName, attributeTone, type ActivityArt, type AttributeTone } from "@/lib/activityArt";
import type { ComponentType } from "react";
import { cx } from "./cx";
import type { GameIconName } from "./drawings";
import { GameIcon } from "./icons";
import type { ProgressTone } from "./ProgressBar";

// The icons of activities and attributes (R11.2), in the color of the attribute. They're decoration:
// the name is always beside them.

const TONE_CLASS: Record<AttributeTone, string> = {
  strength: "tone-strength",
  endurance: "tone-endurance",
  dexterity: "tone-dexterity",
  knowledge: "tone-knowledge",
  focus: "tone-focus",
  charisma: "tone-charisma",
};

/** Grey for Vitality, which is on hold. */
export function toneClass(attribute: string): string {
  const tone = attributeTone(attribute);
  return tone ? TONE_CLASS[tone] : "tone-vitality";
}

/** The bar color of an attribute. */
export function attributeBarTone(attribute: string): ProgressTone {
  return attributeTone(attribute) ?? "vitality";
}

/** `sm` for a row in a list, `md` for anything on its own. */
type BadgeSize = "sm" | "md";
const BADGE: Record<BadgeSize, { ring: string; icon: string }> = {
  sm: { ring: "size-9", icon: "size-5" },
  md: { ring: "size-11", icon: "size-6" },
};

/** An activity's icon as plain strokes, for a line in a list. */
export function ActivityIcon({ art, className = "size-6" }: { art: ActivityArt; className?: string }) {
  const name = activityIconName(art);
  return name && <GameIcon name={name} className={cx("text-tone", toneClass(art.attribute), className)} />;
}

/** An icon on its stone, in a brass ring. Unlit, it's one that hasn't been earned yet. */
export function Medallion(props: {
  icon: GameIconName | ComponentType<{ className?: string }> | null;
  /** A tone from the theme (`tone-gold`). */
  tone: string;
  size?: BadgeSize;
  unlit?: boolean;
}) {
  const { icon: Icon, size = "md" } = props;
  return (
    <span className={cx("flex shrink-0 items-center justify-center medallion", BADGE[size].ring, props.tone, props.unlit && "unlit")}>
      {typeof Icon === "string" ? <GameIcon name={Icon} className={BADGE[size].icon} /> : Icon && <Icon className={BADGE[size].icon} />}
    </span>
  );
}

/** An activity's icon on the stone of the attribute it trains. */
export function ActivityBadge({ art, size = "md" }: { art: ActivityArt; size?: BadgeSize }) {
  return <Medallion icon={activityIconName(art)} tone={toneClass(art.attribute)} size={size} />;
}

/** An attribute's own icon as plain strokes. Nothing for Vitality, which is on hold. */
export function AttributeIcon({ attribute, className = "size-5" }: { attribute: string; className?: string }) {
  const tone = attributeTone(attribute);
  return tone && <GameIcon name={tone} className={cx("text-tone", TONE_CLASS[tone], className)} />;
}

/** An attribute's own icon on its stone. */
export function AttributeBadge({ attribute, size = "sm" }: { attribute: string; size?: BadgeSize }) {
  const tone = attributeTone(attribute);
  return tone && <Medallion icon={tone} tone={TONE_CLASS[tone]} size={size} />;
}
