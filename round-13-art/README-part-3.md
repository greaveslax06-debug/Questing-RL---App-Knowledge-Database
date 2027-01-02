# Round 13 art pack, part 3: filling bars and new sounds

The approved look, code and sounds for R13.6b (B-105 and B-107), and the X for R13.6c (B-106), 01/02/2027. The rules are in `docs/IMPLEMENTATION_SPEC.md`. Where this page and a rule disagree, the rule wins.

| File | What it is |
|---|---|
| `bars/bars.js` | The burning edge, the sparks and the burst, as a guide to build from |
| `bars/demo.html` | Plays the bars. Open it through a local web server, from the `round-13-art` folder |
| `bars/bar-fill-1.mp3`, `-2`, `-3` | The fire roar and its thud, 2.35 s each. The thud lands at 1.0 s |
| `sounds/quest-complete.mp3` | A finished quest: a chime, with the seal's thud under it. 1.7 s |
| `sounds/level-up.mp3` | A level-up: today's swell, then one deep, ringing hit at 1.4 s. 7.2 s |
| `sounds/page-turn-1.mp3`, `-2`, `-3` | A page turning, three ways. 1.4 s each |
| `sounds/outdoors-day.mp3` | Outdoors by day, with a faint wind. 121 s |

## Bar colors

The filled part is today's stone with a color laid over it, under today's light and shadow (`bar-fill`). The empty part stays `#08080a`. The contrast is the stone's average against the empty part.

| Stone | Color over it | How much | Contrast before | Contrast now |
|---|---|---|---|---|
| `strength` (also streaks) | `#d8503f` | 75% | 1.3 | 3.5 |
| `endurance` (also mastery and quests) | `#4fb27c` | 50% | 1.6 | 3.6 |
| `dexterity` | `#dc8238` | 50% | 1.8 | 3.6 |
| `knowledge` | `#5590e4` | 65% | 1.4 | 3.7 |
| `focus` | `#a878e2` | 60% | 1.6 | 3.6 |
| `charisma` (also gold) | `#dcae4a` | 25% | 2.7 | 3.7 |
| `character-xp` | `#9f8ae0` | 55% | 1.6 | 3.6 |
| Vitality's grey | `#b0aca4` | 20% | 2.7 | 3.5 |

- The part that was just added is `rgba(255, 240, 205, 0.55)` over the same stone, a little stronger than today's 0.42.
- An unfinished achievement's softened bar: today's 80% opacity and half color bring it under 3 to 1. Full opacity with `saturate(0.6)` keeps every stone at 3 to 1 or more.
- Only bars change. Medallions and buttons keep the darker stone.

## Timing

| What | When |
|---|---|
| One fill | 1.0 s: a slow catch, a quick run and a soft landing (`curve` in `bars.js`) |
| The burst and the glow after it | About 0.55 s, and the last sparks are gone by 0.85 s |
| A finished quest's sound | As the seal lands, at 1.08 s, as today |
| A finished quest's first bar | 1.45 s after the screen opens, as today |
| Each next bar | 0.95 s after the one before |
| The lines under the bars | 4.4 s, in place of 3.35 s |
| The character sheet | All the bars that gained start together |
| A level-up's sound | 0.1 s after the scene starts, as today, so the hit lands with the burst of light at 1.5 s |
| A page's sound | With the turn, as today |

The number beside a bar counts up with its fill.

## Playing the sounds

- All the files are balanced against each other and the ones that stay. Play them at full volume.
- Bars: start each file together with its bar, so the thud lands with the burst. A finished quest's bars use 1, 2 and 3 in order. Everything else uses 1. They replace `bar-fill.mp3` from Round 12, and play over `quest-complete.mp3`, which shouldn't fade out for them.
- Pages: 1, 2, 3, then 1 again. They replace `page-turn.mp3`.
- `quest-complete.mp3`, `level-up.mp3` and `outdoors-day.mp3` replace the files with the same names.
- `outdoors-day.mp3` loops from 0.5 s to 120.5 s, like the one before it.

## The X

On the sleep question and the question about yesterday, in the top right corner, in place of Not now. Two thin lines in the headings' gold (`--accent`), 22 px across with a 1.75 stroke on the icons' 24 px grid (`M6 6l12 12M18 6 6 18`), inside a 44 px button. A screen reader says "Skip".

## Sources and licenses

Each file is cut, shaped and mixed for Questing RL from these recordings, 01/02/2027. All of them are from Pixabay, under the Pixabay Content License: free to use, no credit needed. The original clips can't be passed on by themselves, so they aren't in this repo.

| File | Made from |
|---|---|
| `bar-fill-1.mp3` to `-3` | "Fire in furnace roaring sound effect" by AudioPapkin, https://pixabay.com/sound-effects/fire-in-furnace-318347/, and "Hit Windy Thud" by SoundReality, https://pixabay.com/sound-effects/hit-windy-thud-399086/ |
| `quest-complete.mp3` | "Submission sound", from Pixabay (Travis, 01/02/2027). **Its author and link are still to add.** The thud is from the earlier `quest-complete.mp3`, made in code |
| `level-up.mp3` | "Successful accepted reward" by Tithuh, https://pixabay.com/sound-effects/successful-accepted-reward-523721/. The swell is from the earlier `level-up.mp3`, made in code |
| `page-turn-1.mp3` to `-3` | "Turning pages in a book" by Saviraz (Freesound), https://pixabay.com/sound-effects/turning-pages-in-a-book-96504/, over the earlier `page-turn.mp3`, made in code |
| `outdoors-day.mp3` | "Wind Blowing" by SoundReality, https://pixabay.com/sound-effects/wind-blowing-457954/, under the earlier `outdoors-day.mp3`, made in code |
| `bars.js`, `demo.html` and the X | Made for this project |
