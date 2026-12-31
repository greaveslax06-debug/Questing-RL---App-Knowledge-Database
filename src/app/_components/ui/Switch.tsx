import { cx } from "./cx";

/** Something to turn on or off, as a row that's all one button. */
export function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex min-h-touch w-full items-center gap-3 rounded-md text-left transition hover:brightness-125"
    >
      <span className="min-w-0 flex-1">{label}</span>
      <span
        aria-hidden="true"
        className={cx("flex h-7 w-12 shrink-0 items-center rounded-full border px-0.5", on ? "border-lit bg-good/40" : "border-frame bg-well")}
      >
        <span className={cx("size-6 knob motion-safe:transition", on && "translate-x-4.5")} />
      </span>
    </button>
  );
}
