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

type BadgeSize = "sm" | "md";
const BADGE: Record<BadgeSize, { ring: string; icon: string }> = {
  sm: { ring: "size-9", icon: "size-5" },
  md: { ring: "size-12", icon: "size-7" },
};

/** An activity's icon as plain strokes, for a line in a list. */
export function ActivityIcon({ art, className = "size-6" }: { art: ActivityArt; className?: string }) {
  const name = activityIconName(art);
  return name && <GameIcon name={name} className={cx("text-tone", toneClass(art.attribute), className)} />;
}

/** An activity's icon on a round badge with a gold ring, for a card. It works on stone and on parchment. */
export function ActivityBadge({ art, size = "md" }: { art: ActivityArt; size?: BadgeSize }) {
  const name = activityIconName(art);
  return (
    <span className={cx("flex shrink-0 items-center justify-center rounded-full badge", BADGE[size].ring, toneClass(art.attribute))}>
      {name && <GameIcon name={name} className={BADGE[size].icon} />}
    </span>
  );
}

/** An attribute's own icon as plain strokes. Nothing for Vitality, which is on hold. */
export function AttributeIcon({ attribute, className = "size-5" }: { attribute: string; className?: string }) {
  const tone = attributeTone(attribute);
  return tone && <GameIcon name={tone} className={cx("text-tone", TONE_CLASS[tone], className)} />;
}

/** Any icon on a round badge, in a tone from the theme (`tone-gold`): a drawing's name, or one of the app's own icons. */
export function IconBadge({ icon: Icon, tone }: { icon: GameIconName | ComponentType<{ className?: string }>; tone: string }) {
  return (
    <span className={cx("flex shrink-0 items-center justify-center rounded-full badge", BADGE.md.ring, tone)}>
      {typeof Icon === "string" ? <GameIcon name={Icon} className={BADGE.md.icon} /> : <Icon className={BADGE.md.icon} />}
    </span>
  );
}

/** An attribute's own icon on a round badge. */
export function AttributeBadge({ attribute, size = "sm" }: { attribute: string; size?: BadgeSize }) {
  const tone = attributeTone(attribute);
  return (
    tone && (
      <span className={cx("flex shrink-0 items-center justify-center rounded-full badge", BADGE[size].ring, TONE_CLASS[tone])}>
        <GameIcon name={tone} className={BADGE[size].icon} />
      </span>
    )
  );
}
