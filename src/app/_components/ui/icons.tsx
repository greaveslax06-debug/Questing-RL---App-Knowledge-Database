import type { ReactNode } from "react";
import { cx } from "./cx";
import { DRAWINGS, type GameIconName } from "./drawings";

// The app's own icons, drawn for the theme: plain strokes in the text color, on a 24 by 24
// grid. They're decoration; the button or link that holds one carries the words.

type IconProps = { className?: string };

function Icon({ className, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cx("shrink-0", className)}
    >
      {children}
    </svg>
  );
}

/** Any of the drawings, by name. */
export function GameIcon({ name, className }: IconProps & { name: GameIconName }) {
  const { paths, circles = [] } = DRAWINGS[name];
  return (
    <Icon className={className}>
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
      {circles.map(([cx, cy, r]) => (
        <circle key={`${cx} ${cy} ${r}`} cx={cx} cy={cy} r={r} />
      ))}
    </Icon>
  );
}

/** A drawing that sits in a line of text, as tall as the words, with a little room after it. */
export function InlineIcon({ name, className }: IconProps & { name: GameIconName }) {
  return <GameIcon name={name} className={cx("mr-1.5 inline-block size-text align-text-bottom", className)} />;
}

/** A shield: a safety note. */
export function ShieldIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3.5 5 6v5.5c0 4.3 2.9 7.4 7 9 4.1-1.6 7-4.7 7-9V6Z" />
    </Icon>
  );
}

/** A wax seal with its ribbon: a quest card that can't be accepted. */
export function SealIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 2.8 14 4.4l2.6-.1.7 2.5 2.1 1.5-.9 2.4.9 2.4-2.1 1.5-.7 2.5-2.6-.1-2 1.6-2-1.6-2.6.1-.7-2.5-2.1-1.5.9-2.4-.9-2.4 2.1-1.5.7-2.5 2.6.1Z" />
      <path d="M9.8 10V9a2.2 2.2 0 0 1 4.4 0v1M9 10h6v3.6H9Z" />
      <path d="m8.8 17.2-1.3 4.3 3-1.2M15.2 17.2l1.3 4.3-3-1.2" />
    </Icon>
  );
}

/** Points down, and up when what it opens is open. */
export function ChevronIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m6 9.5 6 6 6-6" />
    </Icon>
  );
}

/** An adventurer's helmet: the Character tab. */
export function HelmetIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3.5c-4.3 0-7 3-7 7.2v6.8l4.6 3h4.8l4.6-3v-6.8c0-4.2-2.7-7.2-7-7.2Z" />
      <path d="M5 11.2h5.2L12 13.5l1.8-2.3H19" />
      <path d="M12 13.5v7M8.3 14.5v2M15.7 14.5v2M12 3.5V1.5" />
    </Icon>
  );
}

/** A scroll with writing on it: the Quest log tab. */
export function ScrollIcon(props: IconProps) {
  return <GameIcon name="scroll" {...props} />;
}

/** A quill over its line of ink: the Log activity tab. */
export function QuillIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 20.5 14.5 9" />
      <path d="M6.8 17.4C5.5 9.5 11 3.8 20.5 3c.2 8.5-4.7 14.8-13.7 14.4Z" />
      <path d="M10.8 13h4.7M13.7 9.9h5" />
      <path d="M11 21h9" />
    </Icon>
  );
}

/** A mill gear: the Settings tab. */
export function SettingsIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="6.5" />
      <circle cx="12" cy="12" r="2.25" />
      <path
        strokeWidth="3"
        strokeLinecap="butt"
        d="M12 5.5v-3M12 21.5v-3M5.5 12h-3M21.5 12h-3M7.4 7.4 5.3 5.3M18.7 18.7l-2.1-2.1M7.4 16.6l-2.1 2.1M18.7 5.3l-2.1 2.1"
      />
    </Icon>
  );
}

/** A die being turned over: reroll a quest card. */
export function RerollIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m12 7 4.3 2.5v5L12 17l-4.3-2.5v-5Z" />
      <path d="M12 12v5M12 12l4.3-2.5M12 12 7.7 9.5" />
      <path d="M2.5 12A9.5 9.5 0 0 1 19 5.6M21.5 12A9.5 9.5 0 0 1 5 18.4" />
      <path d="M19.5 2v4h-4M4.5 22v-4h4" />
    </Icon>
  );
}

/** A plus: something new can go here. */
export function PlusIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 5v14M5 12h14" />
    </Icon>
  );
}
