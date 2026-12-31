/** A quest's character XP reward. */
export function XpReward({ xp }: { xp: number }) {
  return <span className="shrink-0 text-sm font-semibold text-xp">{xp} XP</span>;
}
