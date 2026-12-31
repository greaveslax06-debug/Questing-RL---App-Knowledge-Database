# Round 12 sounds

The sounds for R12.4, approved 12/31/2026. The rules are in `docs/IMPLEMENTATION_SPEC.md`, R12.4.

| File | Plays | Length |
|---|---|---|
| `Dawns_Edge_faded.mp3` | The opening song. The fade is already in the file | 46 s |
| `outdoors-day.mp3` | Behind the character sheet, 5:00 AM to 7:00 PM | 2 min loop |
| `outdoors-night.mp3` | Behind the character sheet, 7:00 PM to 5:00 AM | 2 min loop |
| `library.mp3` | Behind the quest log | 2 min loop |
| `quest-complete.mp3` | A finished quest. It starts with the thud | 3.6 s |
| `level-up.mp3` | A level-up. A swell comes first, and the big hit lands at 1.4 s | 6.5 s |
| `achievement.mp3` | An achievement | 3 s |
| `bar-fill.mp3` | A log's bar fills | 2 s, with most of it in the first 0.6 s |

## Playing them

- **Loops:** start at 0.5 s, and loop from 0.5 s to 120.5 s (`loopStart` and `loopEnd` in Web Audio). The half second at each end overlaps, so the join can't be heard. A plain `<audio loop>` leaves a small gap.
- **Volume:** the files are already balanced against each other, so play them all at full volume. The backgrounds are meant to be mostly quiet, with a small sound every 10 to 12 seconds.
- Fade a background in and out over about half a second when the screen changes.

## Sources and licenses

| File | Source | License |
|---|---|---|
| `Dawns_Edge_faded.mp3` | Made by Travis with Suno on a paid plan, 12/30/2026 | Travis's, under Suno's terms for paid plans |
| All the others | Made from scratch in code for Questing RL, 12/30/2026. No recordings or samples from anyone else | Part of this project, no credit needed |
