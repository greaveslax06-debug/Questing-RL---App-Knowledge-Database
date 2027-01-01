"use client";

import { useEffect, useRef, useState } from "react";
import { figureSrc } from "@/lib/avatars";
import { formatGameDate } from "@/lib/format";
import { fireSizeOf, fireSrc, sceneAt, valleySrc } from "@/lib/guildDoors";
import { DOORS } from "@/lib/sound";
import { streakLength } from "@/lib/streaks";
import type { CharacterSheet } from "@/lib/types";
import { sounds, switches } from "./sounds";
import { Button, Figure, FramedCard, GuildDoors, MovingFire, Picture, cx } from "./ui";

// The daily login (R11.5, and R13.5 with round-13-art/screens/morning-*.jpg): the first visit of each game
// day opens the guild doors onto the valley, where the streak's fire burns. The server says when it's due and
// how big the fire is.

/** The big line under the fire, and the smaller one that goes with it. */
function fireWords({ fire, streak }: CharacterSheet): { title: string; line: string } {
  if (streak.count === 0) {
    return fire.stage === null
      ? { title: "Light your fire", line: "Log anything today to start a streak" }
      : { title: "Your fire is lit", line: "Day 1 counts tomorrow" };
  }
  return {
    title: streakLength(streak.count, streak.unit),
    line:
      fire.daysToGrow === null
        ? "Your flame burns at its brightest"
        : `${streakLength(fire.daysToGrow, "day")} to a brighter flame`,
  };
}

export function DailyLogin(props: {
  sheet: CharacterSheet;
  /** The doors were opened already, on this visit. */
  opened: boolean;
  onOpen: () => void;
  onBegin: () => void;
}) {
  const { sheet, onBegin } = props;
  const button = useRef<HTMLButtonElement>(null);
  // It stays day or night until the player has gone in.
  const [scene] = useState(() => sceneAt(new Date().getHours()));
  // The song's Stop button comes and goes under the words, and the scene shouldn't move when it does.
  const [withSong] = useState(() => switches.isOn("music"));
  useEffect(() => {
    // Both start on the tap, so they're fetched while the doors wait.
    sounds.prepareDoors(DOORS.morning);
    sounds.prepareSong();
  }, []);

  const { title, line } = fireWords(sheet);
  const running = sheet.namedStreaks.filter((s) => s.count > 0);
  const fire = sheet.fire.stage === null ? null : fireSizeOf(sheet.fire.stage);
  const { avatar, look } = sheet;
  return (
    <GuildDoors
      scene={scene}
      needs={[valleySrc(scene), ...(fire ? [fireSrc(fire)] : []), ...(avatar ? [figureSrc(avatar, look)] : [])]}
      opened={props.opened}
      onOpen={() => {
        sounds.playDoors(DOORS.morning);
        sounds.playSong();
        props.onOpen();
      }}
      onLeave={onBegin}
      labelledBy="login-title"
      describedBy="login-streaks"
      focus={button}
    >
      <div className="h-full overflow-y-auto">
        <div className="flex h-full min-h-fit flex-col overflow-clip">
          <div className="relative min-h-56 flex-1 @container-size/sky">
            <div className="scene-behind behind-doors">
              <Picture src={valleySrc(scene)} className="object-cover" />
              {/* More grass, for when the valley stands higher than the bottom of the screen: the same picture, upside down. */}
              <div className="absolute inset-x-0 top-full h-full">
                <Picture src={valleySrc(scene)} className="-scale-y-100 object-cover" />
              </div>
              {fire && <MovingFire size={fire} className="valley-fire" />}
              {avatar && <Figure avatar={avatar} look={look} className={cx("valley-figure", scene === "night" && "brightness-75")} />}
            </div>
            <div className="relative scene-shade-top door-words px-3 pb-20 pt-9 text-center text-over-scene low-sky:pt-4">
              <p>{formatGameDate(sheet.gameDate)}</p>
              <h2 id="login-title" className="mt-2 break-words text-4xl font-bold leading-none text-foreground phone:text-5xl low-sky:text-3xl">
                Welcome back, <span className="block">{sheet.name}</span>
              </h2>
            </div>
          </div>
          <div className={cx("relative shrink-0 scene-shade-bottom door-words -mt-10 flex flex-col gap-4 px-3 pt-10 phone:px-5", withSong ? "pb-song-spot" : "pb-6")}>
            <div id="login-streaks" className="flex flex-col gap-3">
              <div className="text-center text-over-scene">
                <p className="font-display text-5xl font-bold leading-none text-heading phone:text-6xl">{title}</p>
                <p className="mt-1">{line}</p>
              </div>
              {running.length > 0 && (
                <ul className={cx("grid gap-3", running.length > 1 && "grid-cols-2")}>
                  {running.map((streak) => (
                    <li key={streak.name}>
                      <FramedCard className="py-2">
                        <p className="text-sm text-quiet">{streak.name}</p>
                        <p className="font-display text-2xl font-bold leading-tight">{streakLength(streak.count, streak.unit)}</p>
                      </FramedCard>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <Button ref={button} variant="secondary" size="lg" onClick={onBegin} className="w-full">
              Begin the day
            </Button>
          </div>
        </div>
      </div>
    </GuildDoors>
  );
}
