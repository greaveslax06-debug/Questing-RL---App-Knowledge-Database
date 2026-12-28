# Round 11 art pack

The approved art for Questing RL's new look, the Guild Hall at Night (12/28/2026). The rules are in `docs/IMPLEMENTATION_SPEC.md`, Round 11. Names and numbers on the screens are samples.

## What's here

| Folder | What it holds |
|---|---|
| `screens/` | A picture of each screen. Phone screens are 390 by 844, pictured at twice that size |
| `avatars/` | Six avatars, each at Levels 1, 10, 20 and 30: `avatar-1-traveler-level-10.svg` |
| `flames/` | The streak fire at days 1, 3, 7, 30 and 100 |
| `scenes/` | The guild hall at night (daily login), the summit at dawn (quest complete and level-up), the brazier under the fire, the logs that sit in it when no streak is running, and the arch behind the avatar |
| `icons/attributes/` | Strength, Endurance, Dexterity, Knowledge, Focus and Charisma |
| `icons/activity-types/` | One for each of the catalog's 23 specializations |
| `icons/activities/` | Nine for single activities |
| `icons/interface/` | Crown, flame, and the Character, Quest log and Log activity tabs |

Icons are plain strokes in the text color on a 24 by 24 grid, like the app's own `icons.tsx`. Each SVG's gradient ids are its own, except the two scenes, so draw each scene once on a page.

## Avatars

| Avatar | File name | Description |
|---|---|---|
| 1 | `traveler` | Short brown hair, a blue tunic and a lantern staff |
| 2 | `reader` | Glasses, curly dark hair, a violet robe and a book |
| 3 | `smith` | Broad and bald, with a red beard, a leather apron and a hammer |
| 4 | `scout` | A long black braid, a green hood and a bow |
| 5 | `performer` | Golden hair, a feathered hat and a lute |
| 6 | `guard` | Older, with silver hair, a mail shirt and a round shield |

The names are only for files and screen readers. Players see no name or class, because an avatar is only a look.

| Look | Levels |
|---|---|
| `level-01`, plain cloth | 1 to 9 |
| `level-10`, leather and a cloak | 10 to 19 |
| `level-20`, steel and a long cape | 20 to 29 |
| `level-30`, gold and a glow | 30 and up |

## Which activity uses which icon

| Icon in `icons/activities/` | Activity group in the catalog |
|---|---|
| `running` | FIT_RUN |
| `boxing` | FIT_BOXING |
| `gym` | FIT_GYM |
| `guitar` | HOB_GUITAR |
| `cooking` | HOB_COOK, HLT_HOMECOOK |
| `reading` | EDU_READLEARN |
| `meditation` | HLT_MEDITATE |
| `sleep` | HLT_SLEEP |
| `water` | HLT_WATER |

Every other activity uses its specialization's icon from `icons/activity-types/`. The color is always the color of the activity's own attribute, so two activities of one type can have different colors.

## Fonts

Both are free on Google Fonts.

- **Grenze**, 600 and 700: headings, big numbers and main buttons
- **Barlow**, 400, 500, 600 and 700: everything else

## Colors

| Use | Color |
|---|---|
| Background | `#0c1524`, with a glow from `#213c62` through `#13233c` to `#0a1220` |
| Panel | `#13233a` |
| Row inside a panel | `#101d31` |
| Empty part of a bar | `#070d17` |
| Text | `#e8edf5` |
| Quieter text | `#cdd8e8` |
| Headings, links and the current tab | `#ffd77a` |
| Frame: outer line, inner line | `#c1903c`, `#6d5426` |
| Main button | `#f0c766` to `#c98f2c`, edge `#ffe3a0`, shadow `#7a5316`, text `#2a1a05` |
| Red button on parchment | `#a8322a` to `#6f1a16`, text `#fff0d6` |
| Parchment | `#dcc08a`, lighter in the middle, text `#2b1b0c` |
| New part of a bar | `#fff2c4` |
| Day's XP total | `#a2ec9c`, with a soft green glow |

| Bars and icons | Light (text, top of bar) | Deep (bottom of bar, icon) |
|---|---|---|
| Strength | `#ff8f78` | `#c93a2a` |
| Endurance | `#8fe08a` | `#2f9446` |
| Dexterity | `#ffc26b` | `#d57a1c` |
| Knowledge | `#8cc4ff` | `#2b74d0` |
| Focus | `#d0a6ff` | `#8446cf` |
| Charisma | `#ffd77a` | `#cf9327` |
| No attribute (Vitality, on hold) | `#9fb0c8` | `#4a5c78` |
| Character XP | `#c9a8ff` | `#7a45d6` |
| Mastery | `#8fe08a` | `#2f9446` |

| Rarity | Color |
|---|---|
| Common | `#c5cedb` |
| Uncommon | `#8fe08a` |
| Rare | `#8cc4ff` |
| Epic | `#d0a6ff` |
