# Round 13 art pack, part 1: the black book

The approved art for R13.1 to R13.4 (12/30/2026). The rules are in `docs/IMPLEMENTATION_SPEC.md`, Round 13. Names and numbers on the screens are samples, and where a screen and a rule disagree, the rule wins. Part 2 has the guild doors, the valley, the hall and the day's journey, for R13.5 to R13.7.

## What's here

| Folder | What it holds |
|---|---|
| `screens/` | A picture of each screen. Phone screens are 390 by 844, pictured at twice that size. The two `-frames` files show how quest complete and level-up play |
| `page/` | The vellum page, the gold border (whole for a phone, or as a corner and a middle piece), the divider and the gold leaf for titles |
| `stones/` | Polished stone for the bars and medallions, one for each attribute and one for character XP |
| `frames/` | The brass ring around medallions, the picture frame and the wax seal |
| `avatars/` | Three avatars in their arch, at Levels 1, 10, 20 and 30: `guard-level-10.webp` |
| `figures/` | The same avatars without the arch, lit from behind, for the mountain scenes |
| `scenes/` | The mountain top at dusk, and with the clouds broken open |
| `page-turn/` | A working page turn in `demo.html`, its code and its sound |

Icons and fonts don't change: use the ones in `round-11-art/`. Everything here was made for this project.

## Colors

| Use | Color |
|---|---|
| Behind the page | `#0b0a0a` |
| Text | `#e6dfcf` |
| Quieter text | `#b3a994` |
| Headings, links and the open tab | `#dcc08a` |
| Thin lines and borders | `#7c6237`, or the same at 38% between rows |
| Empty part of a bar | `#08080a` |
| Good news, such as time left on a buff | `#a9c79a` |
| Character XP numbers | `#cdbce0` |
| New part of a bar | `rgba(255, 240, 205, 0.42)` over the stone |
| Bottom bar | `#100e0d`, with a `#7c6237` line on top |
| Ribbon on the open tab | `#6e2320` |
| Main button | `stones/strength.jpg` under a soft light, edge `#8d4a3e`, text `#f6ecdb` |
| Other buttons | `rgba(0, 0, 0, 0.30)`, edge `#7c6237`, text `#dcc08a` |

On the plain page, every text color above has a contrast of 6 to 1 or more, and the darkest fleck in the gold leaf has 4.7.

| Stone | Used for |
|---|---|
| `strength`, `endurance`, `dexterity`, `knowledge`, `focus`, `charisma` | That attribute's bars and medallions, and the skills and activities that train it |
| `character-xp` | Character XP, and the Log button |

Attributes on hold keep a neutral grey. Rarity keeps showing its name in words.

## Building a page

- The page is `vellum.jpg`, stretched to cover. `border-phone.webp` fits a phone page of 390 by 762. At any other size, build the border from `border-corner.webp` (74 by 74, turned for each corner, placed 8 px in from the side and 6 px in from the top or bottom), `border-middle.webp` (52 by 17, in the middle of the top and bottom lines) and two thin gold lines between them.
- Content starts about 48 px in from each side, so it clears the vines. On a screen 320 px wide, 30 px is enough.
- Titles are Grenze 700 filled with `gold-leaf.jpg`, clipped to the letters. Keep `#dcc08a` as the text color underneath, for browsers that can't clip.
- Bars are the stone with a soft highlight along the top and a dark edge below, inside a 1 px `#7c6237` line. Square corners, 2 px at most.
- Medallions are the stone in a circle with `ring.webp` on top and the icon in `#f3ecdc`. An unfinished achievement's medallion is the same one, greyed and darkened.

## Quest complete

Timed from when the screen opens. With reduced motion, show the last state straight away.

| Time | What happens |
|---|---|
| 0 to 0.5 s | The title fades in |
| 0.1 to 1.2 s | The picture brightens from 35% to full |
| 0.85 to 1.08 s | The wax seal drops from 2.3 times its size and turns a little. The page dips 3 px when it lands |
| 1.45 s on | The bars fill in turn, 0.75 s each and 0.62 s apart. The number counts up with its bar |
| 3.35 s | The buff line fades in |

The picture is `summit-dusk.jpg` with a figure in front. The figure's feet are at 85.6% of its file's height, and the rock's flat top is at 53.8% of the scene's height. Add a soft shadow under the feet. In the drawing, the scene is 370 px wide and the figure's file 376 px high.

## Level-up

| Time | What happens |
|---|---|
| 0 to 0.5 s | The old level, at dusk |
| 0.5 to 2 s | `summit-light.jpg` fades in over `summit-dusk.jpg`. They line up exactly |
| 1.5 s | The burst of light, a warm glow behind the figure. The number changes, and at Levels 10, 20 and 30 the figure changes to its new look |
| 1.3 to 6 s | Embers rise and fade |
| 2.05 s | The tier fades in, at Levels 10, 20 and 30 |
| 2.4 s on | The unlocks appear one by one, 0.26 s apart |
| 3.3 s | The button |

In the drawing, the scene is 414 px wide and the figure's file 436 px high.

## The page turn

Open `page-turn/demo.html` in a browser and tap the bottom tabs. `page-turn.js` is a guide, not finished code: the app can build it its own way, as long as it looks and feels the same.

- The turn takes 0.9 s, and the page lands at 0.62 s going forward and 0.75 s going back.
- `page-sound.mp3` starts with the turn. The buzz is one 14 ms tick when the page lands.
- The demo turns pictures of screens. In the app, the page being turned can be the live screen, or a plain vellum page if that's smoother on slower phones.

## Avatars

| File name | Name on the picker | Line under it |
|---|---|---|
| `guard` | Guard | Steady and strong |
| `scout` | Scout | Quick and watchful |
| `scholar` | Scholar | Curious and calm |

| Look | Levels |
|---|---|
| `level-01`, no gear yet | 1 to 9 |
| `level-10`, first gear | 10 to 19 |
| `level-20`, full gear | 20 to 29 |
| `level-30`, gilded | 30 and up |

For a screen reader: "Rowan as the Guard, hooded, with the face hidden".
