/** A quest's character XP reward, in the accent. */
export function XpReward({ xp }: { xp: number }) {
  return <span className="shrink-0 text-sm font-semibold text-accent">{xp} XP</span>;
}
