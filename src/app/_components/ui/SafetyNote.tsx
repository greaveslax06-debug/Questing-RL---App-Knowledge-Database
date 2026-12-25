import { cx } from "./cx";
import { ShieldIcon } from "./icons";

/**
 * An activity's short "listen to your body" line (docs/ACTIVITY_CATALOG.md, safety_note).
 * Renders nothing for an activity without one.
 */
export function SafetyNote({ note, className }: { note: string | null; className?: string }) {
  if (note === null) return null;
  return (
    <p className={cx("flex items-start gap-2 text-left text-sm", className)}>
      <ShieldIcon className="mt-0.5 size-4" />
      <span>{note}</span>
    </p>
  );
}
