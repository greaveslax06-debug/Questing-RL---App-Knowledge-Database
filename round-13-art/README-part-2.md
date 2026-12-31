# Round 13 art pack, part 2: doors, valley, hall and journey

The approved art and door sounds for R13.5 to R13.7 (12/31/2026). The rules are in `docs/IMPLEMENTATION_SPEC.md`, Round 13. Names and numbers on the screens are samples, and where a screen and a rule disagree, the rule wins. Colors, frames, fonts and figures are in part 1 (`README.md`, same folder).

## What's here

| Folder | What it holds |
|---|---|
| `screens/` | A picture of each screen. The `-frames` files show how the doors and the journey play |
| `scenes/` | The valley by day and by moonlight, the empty hall, and the long path for the day's journey |
| `doors/day/`, `doors/night/` | The doors in ten steps. `doors-0.jpg` is closed. Steps 1 to 9 have a see-through opening, so any scene can sit behind them |
| `fire/` | Moving fire: the streak fire at five sizes, the hearth, and the hearth in white-gold |
| `orbs/` | Six orbs at seven steps each, and their glow |
| `trophies/` | One trophy for each kind of achievement |
| `sounds/` | The doors opening, in the morning and in the evening |
| `code/` | The code behind the design sketches. A guide, not finished code |

Everything was made for this project: the paintings, the moving fire and the sounds are all made in code, so nothing needs a license or credit.

All positions below are in pixels on a phone screen of 390 by 844. Scenes are painted at twice that size. On other screens, scale the whole scene together to cover the screen, so the pieces stay lined up. Words and buttons stay outside that scaling.

## Moving fire

Each fire file is a sheet of 24 frames, 6 across and 4 down, on a clear background. Show one frame every 72 ms and start again after the last: the loop has no seam. With reduced motion, keep the first frame still.

| File | Where | Center | Bottom | Shown at |
|---|---|---|---|---|
| `streak-1` to `streak-5` | The valley's brazier | 195 | 506 | 165 by 275, the same for all five |
| `streak-3` | The two braziers beside the doors | 66 and 324 | 629 | 104 by 173 |
| `hearth` | The hall | 195 | 717 | 190 by 164 |
| `hearth-white-gold` | The hall, when all six orbs are at step 4 or higher | 195 | 717 | 200 by 174 |

| Streak | File |
|---|---|
| None | No fire. The brazier in the valley paintings is already unlit, with its logs |
| 1 or 2 days | `streak-1` |
| 3 to 6 days | `streak-2` |
| 7 to 29 days | `streak-3` |
| 30 to 99 days | `streak-4` |
| 100 days or more | `streak-5` |

Behind each fire, a soft warm glow (`rgb(255, 150, 60)`, screen blend) lights the grass or the room. It gets wider and stronger with the fire.

## The doors opening

It takes 3 seconds from the tap. `day` is for the morning visit from 5:00 AM to 7:00 PM. `night` is for the morning visit at other times, and always for End the day.

| Time | What happens |
|---|---|
| 0 s | The door sound starts, and "Tap to enter" fades out |
| 0 to 1.9 s | The doors go from step 0 to step 9, slow at both ends. Keep the lower step on top and fade it out over the next one |
| 1.3 to 2.8 s | The view moves through the doorway: the doors and their braziers grow to 2.7 times their size, from a point 59% of the way down |
| 2.0 s | The doors land in the sound |
| 2.3 to 2.9 s | What's left of the doors fades out |
| 2.6 to 3 s | The words and buttons fade in |

`pose(k)` in `code/doors-and-hall.js` has the exact curves. Load the whole set before "Tap to enter" shows. A set of doors is about half a megabyte.

`doors-morning.mp3` goes with the login, and `doors-evening.mp3`, with a hearth in it, with End the day. Both last 5 seconds and follow the sound effects switch.

## The valley

The figure is the player's avatar from `figures/`, at its own level. Its center is at 104, its feet at 593 and its file 124 high. By moonlight, darken it to about 78%.

## The hall

| Piece | Where |
|---|---|
| The newest achievement, on the mantel | 195, 455 |
| Top shelf | 106, 195 and 284, at 227 |
| Lower shelf | 106, 195 and 284, at 336 |
| The avatar | Center 292, feet 758, file 170 high |

A trophy is shown at 100 by 110, and its foot sits at the point in the table: half its width across and 100 down. Put a small soft shadow under it. The names sit on the front edge of the shelf under each trophy, 14 px, and fade in with the other words. The mantel says "New today: Two Roads" when the achievement was earned that day, and just its name otherwise.

Fill the mantel first, then the top shelf from left to right, then the lower one, newest first. When a shelf holds one trophy it stands in the middle, and two stand left and right.

| Trophy | Achievements |
|---|---|
| `level` | Adventurer, Seasoned Hero, Living Legend |
| `streak` | Every streak achievement, and Comeback Story |
| `quest` | Challenge Accepted, Bounty Hunter, Veteran Adventurer, World Walker |
| `two-roads` | Two Roads |
| `fitness`, `health`, `career`, `education`, `hobbies` | The four achievements of that life category |

"See your day again" sits under "Welcome home" whenever there's a journey to watch again.

## The orbs

`orbs.webp` and `orb-glow.webp` are sheets with 7 steps across, from resting to blazing, and 6 attributes down, in the order of this table. The hall painting already has all six at step 1. Lay the right orb over it, then the glow on top.

| Attribute | Center |
|---|---|
| Strength | 63, 582 |
| Endurance | 104, 542 |
| Dexterity | 161, 520 |
| Knowledge | 229, 520 |
| Focus | 286, 542 |
| Charisma | 327, 582 |

An orb is shown at 60 by 65, with its center 30 across and 26 down. A glow is shown at 150 by 150, with its center in the middle.

## The day's journey

`day-path.jpg` is shown at 1040 by 845 and slides left under a screen 390 wide. `code/journey.js` draws everything else: the orb, the lights on the path, the streams of color and the bursts. `ROAD` in it holds the height of the path along the picture.

| Time | What happens |
|---|---|
| 0.5 to 6.8 s | The orb travels the day, slowing at the end. Each activity shows its card as the orb reaches it |
| 6.8 to 8.5 s | The evening doors open, and the orb flies through |
| 8.95 to 10.2 s | It splits into six, and each part flies to its orb |
| 9.6 to 10.2 s | The orbs trained that day change from yesterday's step to today's, one by one |
| 10.2 to 11 s | The words fade in |

| Burst | How it looks |
|---|---|
| A finished quest | Two gold rings and sparks, 0.95 s |
| A level-up | A beam of light from the path to the sky, with rings on the ground, 1.5 s |
| An achievement | Twelve turning rays of gold and ember red, 1.4 s |

When several happen at once, their bursts play together on one card. The card adds a line for each, such as "Level 13" or "Achievement: Two Roads". A day with one activity takes the same path with one light on it.
