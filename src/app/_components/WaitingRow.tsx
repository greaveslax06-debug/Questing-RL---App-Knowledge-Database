import Link from "next/link";
import { Button, Card, Medallion, buttonClass, type GameIconName } from "./ui";

/** Something on the character sheet that waits for the player: what it is, and the way to it. */
export function WaitingRow(
  props: { icon: GameIconName; title: string; line: string; action: string } & ({ href: string } | { onClick: () => void }),
) {
  // The action's name alone ("Open") says too little to a screen reader.
  const label = `${props.action}: ${props.title}`;
  return (
    <Card className="flex items-center gap-3">
      <Medallion icon={props.icon} tone="tone-gold" size="sm" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{props.title}</p>
        <p className="text-sm text-quiet">{props.line}</p>
      </div>
      {"href" in props ? (
        <Link href={props.href} aria-label={label} className={buttonClass("link", "md", "shrink-0")}>
          {props.action}
        </Link>
      ) : (
        <Button variant="link" onClick={props.onClick} aria-label={label} className="shrink-0">
          {props.action}
        </Button>
      )}
    </Card>
  );
}
