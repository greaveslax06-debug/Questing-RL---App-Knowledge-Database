<!-- Main copy lives in the GitHub repo. The Drive copy is a backup: do not edit it there. -->
# Questing RL

Questing RL turns real-life self-improvement into an RPG. The player's character levels up from things they actually do: logging activities (a gym session, a study block) and completing quests built from those activities. Real life is the game world; the app is the quest log and character sheet.

## Current goal: MVP Phase 2, in rounds

The vertical slice is done and live. Phase 2 grows it into the full MVP one round at a time (`docs/ROADMAP_PHASE_2.md`). Each round is one bigger item plus a few small wins, built milestone by milestone from `docs/IMPLEMENTATION_SPEC.md`. Read both, and `PROGRESS.md`, before starting any task.

**Built so far (the slice and Round 1):** Google sign-in, short character creation, activity logging with corrections, character XP and levels (the level never goes down; XP owed), skill mastery with skill slots, Standard quests (3-card offers), quest progress, the Challenge Accepted achievement, and game days based on the player's time zone.

**Round 2 (built):** a shared theme (design tokens and reusable components), the Turn in button, the main streak with Ilyra's Grace (`docs/STREAK_SYSTEM.md`), and the final mentor lines with the Hobbies mentor, Bard Wren (R2.5).

**Round 3 (built): more achievements** (`docs/ACHIEVEMENT_SYSTEM.md`), R3.1 to R3.4 in the spec: the achievement catalog (R3.1), the rules library (R3.2), unlocking in the app with the backfill (R3.3) and the Achievements tab (R3.4).

**Round 4 (built): the daily loop** (`docs/DAYS_AND_TIME_ZONES.md` v0.5, `docs/STREAK_SYSTEM.md` v0.3, `docs/LOGOUT_RITUAL.md` v0.7), R4.1 to R4.4 in the spec: the midnight days rules library (R4.1, built), midnight days in the app (R4.2, built), End the day (R4.3, built), Missed Day Entry (R4.4, built) and the day recap (R4.5, built; the spec has it under R4.3). Round 12 replaced Missed Day Entry.

**Round 5 (built): attributes and load pools** (`docs/CHARACTER_CREATION.md` v0.6, `docs/ATTRIBUTES.md` v0.4, `docs/QUEST_SYSTEM.md` v0.4, `docs/ACTIVITY_CATALOG.md` v0.4), R5.1 to R5.4 in the spec: the character creation intake (R5.1, built), the attribute and load pool rules library (R5.2, built), attributes in the app (R5.3, built), and diminishing returns with the room check (R5.4, built). Vitality is on hold, so six attributes are built.

**Quest round (built): the core gameplay loop**, between Round 5 and Round 6 (decided 12/24/2026), Q1 to Q8 in the spec: log XP sticks (Q1, built), the new catalog (Q2, built), the amount picks the version (Q2b, built), the quest card rules library (Q3, built), the new quest log (Q4, built), modifying and creating quests (Q5, built), dropping and stale quests (Q6, built), hidden mastery (Q7, built) and editing logs (Q8, built).

**Round 6 (built): buffs, debuffs and sleep** (`docs/BUFFS_DEBUFFS.md`, `docs/SLEEP_SYSTEM.md`, `docs/STREAK_SYSTEM.md`), R6.1 to R6.5 in the spec: what was left from the quest round (R6.1, built), the buff and debuff rules library (R6.2, built), buffs and debuffs in the app (R6.3, built), the sleep check-in (R6.4, built) and the Well Rested! and Forged Weekly! streaks (R6.5, built).

**Round 7 (built): Elite quests and upgrades** (`docs/QUEST_SYSTEM.md`, `docs/LEVEL_UNLOCKS.md`, `docs/DAYS_AND_TIME_ZONES.md`), R7.1 to R7.5 in the spec: the Elite and upgrade rules library (R7.1, built), when it was done (R7.1b, built), Elite quests in the app (R7.2, built), choosing Elite quests and the 4th card (R7.3, built), upgrades and rarity (R7.4, built), simpler activities (R7.3b, built after R7.4) and Boxing in the catalog (R7.5, built).

**Round 9 (built): automatic logout and finishing yesterday's logout** (`docs/LOGOUT_RITUAL.md`), R9.1 and R9.2 in the spec: rules and records (R9.1, built) and finish yesterday in the app (R9.2, built). Round 12 replaced both screens.

**Round 10 (built): the level journey** (`docs/LEVEL_UNLOCKS.md`, `docs/CHARACTER_AND_MASTERY.md`, `docs/ATTRIBUTES.md`, `docs/QUEST_SYSTEM.md`), R10.1 to R10.5 in the spec: skill swaps and suggestions (R10.1, built), identity titles and recaps (R10.2, built), the daily focus (R10.3, built), skill upkeep, which is mastery and attribute decay (R10.4, built), and Kren's Codex (R10.5, built). New unlocks for Levels 14, 17 and 19 aren't designed yet.

**Round 11 (built): the new look** (`round-11-art/`, whose README has the approved colors and fonts), R11.1 to R11.6 in the spec: the design system (R11.1, built), icons and log cards (R11.2, built), avatars (R11.3, built), reward screens (R11.4, built), the daily login (R11.5, built) and say less (R11.6, built).

**Round 12 (built): your own activities, music and sound** (`round-12-sounds/`, whose README lists every sound and its source), R12.0 to R12.4 in the spec: log for another day (R12.0, built), weight training and the fitness streak (R12.1, built), your own activities (R12.2, built) and music and sound (R12.4, built). R12.3 is set aside: Levels 14 and 17 stay open (decided 12/30/2026).

**Round 13 (built): the black book** (`round-13-art/`, whose README has the approved colors, sizes and timings, and README-part-2 the second pack), R13.1 to R13.7 in the spec: the black book (R13.1, built), three avatars (R13.2, built), quest complete and level-up (R13.3, built), turning pages (R13.4, built), the guild doors (R13.5, built), the hall and its orbs (R13.6, built) and the day's journey (R13.7, built). Only looks and sounds change: no XP, limit or reward. Where a drawing and a rule disagree, the rule wins.

**Later rounds. Do not build these until their round, even though other docs describe them:** quest chains (Round 14), light mode, gear and cosmetics. Round 8 (adaptive questing, interest scores and Hide similar quests) is on hold and out of the MVP (decided 12/27/2026). Post-MVP items, such as currency and a mobile app with notifications, stay out.

## Stack

- Next.js (App Router) with TypeScript in strict mode, plus Tailwind CSS
- PostgreSQL with Prisma 6 (`prisma/schema.prisma` is the database source of truth). Stay on Prisma 6: the schema sets `url` in the datasource block, which Prisma 7 no longer accepts.
- Auth.js (NextAuth) with the **Google provider only** and the Prisma adapter. No passwords anywhere.
- Zod to validate every API input
- `date-fns` with `@date-fns/tz` for all time zone math
- Vitest for unit tests
- npm

## Commands

Update this section if the setup changes.

```bash
npm run dev                              # local dev server
npm run build                            # production build (must pass before a step is done)
npm run lint
npm test                                 # Vitest
npx prisma migrate dev --name <change>   # create and apply a migration
npx prisma db seed                       # load the activity catalog and starter data
npx prisma studio                        # inspect the database
npm run db:live:migrate                  # apply migrations to the live database
npm run db:live:seed                     # load the catalog into the live database
```

`npm run build` and the dev server share the `.next` folder. If the dev server reports that a new function "is not a function" after a build, restart it.

**Live app:** deployed on Vercel from `main`, with its own Supabase database (separate from the local one). The app holds real characters, so database changes are tested locally first. The live connection string lives in `.env.live` (never committed), which only the two `db:live` scripts read. After merging a migration into `main`, run `npm run db:live:migrate` straight away; after a catalog CSV update, run `npm run db:live:seed`. Say which of these a pull request needs in its description. The app's own settings (database URL, Auth.js and Google values) are set in the Vercel project, not in files.

## Project structure

```
src/app/                  pages, plus API route handlers in src/app/api/
src/app/globals.css       the theme: every color, size and spacing value, as Tailwind tokens
src/app/fonts.ts          the theme's fonts
src/app/_components/ui/   shared components (Page, Button, Card, Panel, Medallion, icons, Tabs, MomentDialog, RewardScreen...)
src/app/_components/TabBar.tsx     the bottom tab bar, and which screens show it
src/app/_components/GameState.tsx  the character sheet the screens share, and its loading
src/server/game/          game rules: pure functions, no database or framework imports
src/server/game/config.ts every tunable number (XP ranges, curves, limits, slot formulas)
src/server/services/      loads data, calls game rules, saves results in one transaction
src/server/services/catalog.ts   whose activities a query reads: the catalog's, and the player's own
src/server/catalog/       parses and validates the catalog CSVs for the seed (pure, tested)
src/server/auth.ts        Auth.js setup
src/lib/                  types and helpers that are safe to use in the browser
public/sounds/            copies of round-12-sounds, and the page's and the doors' from round-13-art, which a test compares
public/book/              the black book's pictures: small copies of round-13-art, at the size they're shown
public/doors/, public/fire/   the guild doors in ten steps, by day and by night, and the moving fire in five sizes, plus the hall's hearth
public/orbs/, public/trophies/   what stands in the guild hall: small copies of round-13-art
prisma/schema.prisma
prisma/seed.ts
prisma/data/activities.csv    exported from the ACTIVITY_CATALOG sheet; never edit by hand
prisma/data/mentor_lines.csv  exported from the same sheet's MentorLines tab
docs/                     design docs, exported from Google Drive (source of truth)
PROGRESS.md               where the build stands and what's next
```

## Architecture rules

1. **All game rules run on the server.** Pages and components never calculate XP, levels, quest progress or dates. They call API routes and render what comes back. A mobile app will reuse the same API later, so use route handlers rather than Server Actions for game actions.
2. **API routes stay thin:** check the session, validate the input with Zod, call a service and return JSON.
3. **Game rules are pure functions with unit tests.** Pass in `now` and a random number function rather than reading the clock or calling `Math.random()` inside a rule, so tests are deterministic.
4. **Never trust the client.** The client only sends choices and amounts ("reroll card 1", "log 30 MINUTES of FIT_WALK_L"). The one time it sends is when an activity was done, which the server checks. The server decides dates, XP, rewards and card contents, and ignores any date, XP, rarity or reward the client sends.
5. **Rewards are granted once.** Every action that grants a reward runs in one Prisma transaction, backed by unique constraints and an `XpLog` entry, so it can't pay twice.
6. **Ownership:** every query is scoped to the signed-in user. A record that belongs to someone else returns "not found".
7. **Time:** store every timestamp in UTC. Work out the game date from the player's named time zone (for example `America/New_York`). Never use the server's local time.
8. **No magic numbers in game rules.** Tunable values live in `config.ts`.

## Game rules built so far

This is a summary. If it disagrees with `docs/`, the docs win. Flag the mismatch. Add each round's rules here as they're built.

### Game day (`docs/DAYS_AND_TIME_ZONES.md`)
- A day runs from midnight to midnight in the player's time zone. Its game date is its calendar date. Game dates never repeat or go backwards. The sleep schedule doesn't move the day.
- **Late-night window (12:00 to 3:00 AM, `GAME_DAY.lateNightWindowMinutes`):** logging asks "It's late. Did this happen on Monday, December 7?", naming the day that just ended. The app sends only `lateNight` YES or NO; without an answer the server refuses with 409 `LATE_NIGHT_ANSWER_NEEDED` and names the day. Yes: the log counts for that day, with its limits and streak, and only toward quests picked on that day or earlier (`Quest.pickedOn`). No: it counts for today. Outside the window any answer is ignored. It's asked only for a log left at Now: a time the player picked answers it (When it was done, below).
- A day **closes** when its window ends. Until then its logs can still be changed or deleted. Streak judging waits for it.
- **Time zone:** it follows the device and isn't a setting. The character sheet request carries it in the `X-Time-Zone` header; when it's valid and different, the server saves it straight away and returns `TIME_ZONE_CHANGED` (the one-line notice).
  - After a move west, the player stays on their date until it comes round in the new zone.
  - A date skipped by a move far east is passed over (`PassedOverDate`): neither marked nor missed, and never listed under Another day.
  - A change closes the day that just ended if it's made during the late-night window (decided 12/11/2026).
- Bedtime and wake time changes apply straight away, as often as the player likes.
- **In code:** rules are in `gameDay.ts`. A `DayClock` is the time zone plus `floorDate`, the lowest date the player can be on (`Character.floorDate`: their first game date, or the one they were on at their last time zone change). `dayStateAt` gives today, the window's date and `closedThrough`; `logGameDate` and `changeTimeZone` do the rest. Services read it through `services/day.ts`. `otherDays` (`anotherDay.ts`) lists the earlier days that can be logged to.
- Day-change effects (daily limits, the fresh quests question, stale quests) are worked out on the next request. No scheduled jobs are needed so far.

### End the day (`docs/LOGOUT_RITUAL.md`)
- The "End the day" button on the character sheet opens `/end-day`: the day recap, then the logout log ("What else did you do today?", with the same quick picks, search and categories as the log screen), then a close with that day's XP, completed quests and streak. Skipping the log is always allowed. The player stays signed in.
- The day is recorded (`EndedDay`, one row per character per game date) when the player moves on to the close, not when they open the logout log. Ending it again changes nothing and shows the close with the latest numbers. It grants nothing and locks nothing: logging still works.
- An ended day can still be logged to with Another day.
- **Late-night window:** it asks "It's late. Are you ending Monday, December 7?" first. The answer goes along with every log made in that visit, so it isn't asked again for each one. The app sends only YES or NO; without an answer the server refuses with 409 `LATE_NIGHT_ANSWER_NEEDED`. A yes after 3:00 AM is refused (409 `DAY_CLOSED`), so it never ends the new day by mistake.
- **Day recap ("Today so far"):** the day's focus quests, quests completed that day, quests its logs moved forward, every activity logged (still correctable there), and the XP, achievements, buffs and debuffs earned. It updates after each log, and shows the day being ended after midnight.
  - In the late-night window, the day that just ended shows each quest as that day left it, even if a log for the new day has moved or completed it since.
  - Achievements follow the day their XP is dated to. Level achievements pay no XP, so they follow the log or quest that earned them.
- The recap's and the close's XP is every `XpLog` entry of that game date: logs after corrections, quests and achievements.
- **In code:** rules are in `game/endDay.ts`, the service is `services/endDay.ts` (`POST /api/day/end`). The recap comes with each open day's logs (`services/dayRecap.ts`, `GET /api/logs/today`). The log screen and the logout log share `Logbook.tsx`.

### Logging for another day (`docs/LOGOUT_RITUAL.md`, Logging for Another Day; `docs/STREAK_SYSTEM.md`, Filled-In Days)
- "When did you finish?" has an Another day button, on the log form and on Turn in, with the 3 days before today. End the day's logout log doesn't have it.
- **Listed days:** never one before the character's first game date or one a time zone change passed over. A day that was ended, filled in or finished is listed too. In the late-night window, picking yesterday there also answers the late-night question.
- **The app never sends a date.** It sends back the id the server gave the day (`dayId`), and an id that isn't listed any more is refused (409 `DAY_NOT_OPEN`). A time on another day is refused too.
- **Its time** is the last moment of that day, unless the player picks that morning, that afternoon or another time on it.
- **It counts as if it was logged on time:** full rewards within that day's limits, attributes, and quests that were active when it was done. It marks the day for streaks: a Grace used that day comes back, and a streak it broke is restored.
- **Buffs and debuffs:** only yesterday's logs earn them and are changed by them. Older days do neither (`addedToOlderDay`).
- **Changing it:** for 2 hours after it was first saved, by the server's clock (`changeableUntil`), even after its day has left the list. Editing doesn't start them again. After that it's refused (409 `LOG_CLOSED`). It shows on the log screen under its own date until then. A log made while its day was open follows Corrections, below.
  - Deleting one works out that day and every later one again. The warning also names what the streaks lose and a Grace it would use. Streak achievements it no longer supports are taken back with their XP, and so is the personal best it raised (decided 12/29/2026).
- **The morning question** ("Nothing logged yesterday. Add something?") shows from 3:00 AM until midnight, only when yesterday has no logs and wasn't ended with End the day. A sleep check-in alone doesn't count as a log. It comes before streak news, the daily login and everything else that day.
  - "Open the log" opens the log with yesterday picked. "Not now" puts it away for the day (`LateLogout.skippedAt`). Logging something for yesterday settles it too, even if that log is deleted.
  - While it waits, yesterday isn't judged for streaks, and "Still on your path?" waits.
- **An Elite quest whose last day was yesterday** waits until midnight. Logs for any of the 3 days can complete it, and today's can't. Deleting the log that finished it, once its time is up, ends it (EXPIRED) and deals new cards.
- **From before Round 12:** logs made with Missed Day Entry keep `ActivityLog.missedDayEntry`. They can't be changed and never count toward quests. `FilledDay` is only history.
- **In code:** rules are in `game/anotherDay.ts`, `rejudgeDay` (`game/streaks.ts`) and `correctionBlock` (`game/logging.ts`). `pastDays` (`services/day.ts`) lists the days, `createLog` and `correctLog` (`services/logs.ts`) save and change the logs, `recountDay` (`services/streaks.ts`) works the streaks out again, and `skipYesterday` is in `services/yesterday.ts`. The screens are `DoneAtField.tsx`, `Logbook.tsx` and `YesterdayQuestion.tsx`, and the warning's text is in `lib/editWarning.ts`.

### Character creation and the intake (`docs/CHARACTER_CREATION.md`)
- Six screens: avatar and name, about you, how active you are, interests, starter skills, your day. Every question says why it's asked.
- **Required:** an avatar and a name (Avatars, below), birth year, strength and cardio frequency, and 1 to 3 interests (the catalog's specializations, from its activities). **Optional:** sex, weight and the exercise limitation; null means not answered or deleted. A Yes to the limitation shows a safety note and seals Heavy physical quest cards (Modifying and creating quests, below).
- **Age:** players must be 18 or older. Only the year is asked, so anyone who turns 18 this year is let in (decided 12/12/2026). The server uses the year of the player's game date. A later birth year stops creation.
- **Weight** is stored in kg to two decimals. The unit shown follows the device's region (lb in the US) and can be switched.
- **Starter skills:** an interest with one skill pre-fills it; an interest with several, such as Music, only suggests them under "From your interests" (decided 12/12/2026). Interests are saved for R8 and do nothing else yet.
- **Characters made before R5.1** see the "Complete your character" card until they answer (`/complete-character`, the same three screens, saved together). It never blocks play.
- **Changing answers:** "Your answers" on the Settings screen. Any answer can be changed, and only the optional ones deleted. A changed birth year or frequency counts from that game date on: `TrainingAnswers` keeps one row per date a change was made, so a past day worked out again uses the answers it had. A day before the first row has no answers.
- **Privacy:** the answers are health-related. Only return them to their own player, never log them, and store nothing beyond the doc's list.
- **In code:** rules are in `game/intake.ts`, inputs and labels in `lib/intake.ts`, saving in `services/settings.ts` (`PATCH /api/character/intake`), and the screens in `IntakeFields.tsx`.

### Character (`docs/CHARACTER_AND_MASTERY.md`, `docs/XP_TABLES.md`, `docs/LEVEL_UNLOCKS.md`)
- "Level" always means the character level. Levels 1 to 30.
- Level 2 needs 50 XP. For Level 3 and up, XP for that level = 100 + 17.81 × (L − 2)^1.5, rounded to the nearest 5.
- **The level never goes down.** Store total XP and the highest level reached (`levelReached`); the level is the higher of that and the level the XP gives.
- **XP owed:** when a correction takes back XP the level needed, the level stays and the difference is owed. It's worked out (the XP the level needs minus total XP), not stored. New XP repays it before the bar moves toward the next level, and there's no second level-up moment.
- Standard quest slots = 1 + floor(level ÷ 3). Skill slots = min(12, 5 + floor(level ÷ 4)). Slots and unlocks are never taken away.
- The "next unlock" line and the level-up moment name only the unlocks that are built: modifying quests and status effects (Level 2), quest slots, Elite quest slots (Levels 5 and 20), the Codex and its entries (Levels 5 to 12), skill slots, the daily focus (Level 7), quest upgrades (Level 10, with better odds at 20 and 30), the 4th card (Level 11), skill upkeep (Level 13), identity titles and the avatar's look (Levels 10, 20 and 30) and recaps (Levels 10 and 20) (`levelUnlocks` in `game/slots.ts`).
- "Challenge Accepted" achievement: +50 XP on the first quest completion. Add all XP from the event (logs, quests, achievements) before checking for a level-up.

### Avatars (`docs/CHARACTER_CREATION.md`; R11.3 and R13.2 in the spec)
- Three hooded avatars, the Guard, the Scout and the Scholar, and a character has one (`Character.avatar`). It's only a look: it changes nothing about quests, XP or the title.
- **The look** follows the character's level, which never goes down: no gear yet, first gear from Level 10, full gear from 20 and gilded from 30. It's worked out, never saved (`avatarLook`).
- **Choosing:** required in character creation, with none picked at first. A character without one is asked once, after the moments and the morning's questions, and can't put it away. Settings switches it at any time, for free.
- The app sends only which avatar (`PATCH /api/character/avatar`). A look or level sent along is ignored.
- A name and one short line show where one is picked, and nowhere else. A screen reader also hears "Rowan as the Guard, hooded, with the face hidden".
- R13.2 emptied every pick when the set started over.
- **In code:** the list, names and screen reader text are in `lib/avatars.ts`, the rule in `game/avatars.ts`, the pictures in `public/avatars/` (with the arch) and `public/figures/` (without it, for the reward screens), both small copies from `round-13-art/`, the empty arch in `ui/AvatarArch.tsx` and the screens in `AvatarPicker.tsx`.

### The character sheet's first tab (R11.3)
- In order: name, level and title with the main streak beside them, the XP bar with its numbers on it, the avatar in its arch with three attributes on each side, buffs and debuffs, what waits for the player, the named streaks, End the day, the Codex, then the next unlock and the totals.
- A tap on the streak or an attribute opens its details, one attribute at a time.
- Something new that waits for the player is a `WaitingRow`. In code: `CharacterTab.tsx`.

### Reward screens (R11.4 and R13.3 in the spec)
- **A finished quest** gets a full screen: the avatar on the mountain at dusk in a framed picture, stamped with the wax seal, then a bar each for character XP, mastery and the attribute, and any buff the log started. An ordinary log only fills the bar on its card.
  - Character XP is the quest's plus the finishing log's, before achievements. Mastery and the attribute are that log's own, as its card shows them. When one log finishes several quests, its share is on the first screen.
  - No mastery bar for a skill that isn't in a slot, and no attribute bar for Vitality's activities.
  - A bar that reaches the next level stops full at the level it was on, and the new look waits for the level-up screen.
- **A level-up** fills the page: the clouds break open behind the avatar, and in the burst of light the old number turns into the new one, and the old look into the new one at 10, 20 and 30. Then come the level, its tier at 10, 20 and 30 (`LEVEL_TIERS`), a new title, one short row for each unlock, and the avatar's new look. A new unlock needs a row in `unlockRows` and words in `nextUnlockLine`.
- **Order:** as the events arrive, one at a time. Only the recap moves, to right after its level-up. Everything else keeps its smaller card (`MomentDialog`).
- **When each part plays** is in `lib/rewardTiming.ts`, sounds included: they come with the seal and the burst of light. The level-up's starts 1.4 seconds before the burst, because it swells before its big hit. Nothing starts until the pictures have loaded, or 1.5 seconds have passed.
- Every animation is under `motion-safe:`, so reduced motion shows the final state. A number counts up only when its animation starts.
- **The scene** is `public/scenes/summit-dusk.webp` and `summit-light.webp`, which line up, with the avatar from `public/figures/` in front. Their places are utilities in `globals.css` (`picture-...`, `level-...`). On a short screen the picture gets smaller before the list scrolls.
- **In code:** rules are in `game/questGains.ts`, the service in `services/questGains.ts`, the screens in `RewardScreens.tsx` and `ui/RewardScreen.tsx`, and the order in `Moments.tsx`.

### Identity titles and recaps (`docs/LEVEL_UNLOCKS.md`)
- **Title:** from Level 10, shown under the character's name. It follows the specialization with the most mastery XP from logs in the last 90 days, counting only skills in a slot and using each activity's own specialization. The sleep check-in doesn't count.
  - The tier follows the level (10, 20, 30). The titles are `TITLES` in `config.ts`, by the catalog's specialization names. A renamed or new specialization needs its titles there, or a test fails.
  - **Checked** at the first visit of each game day, and when the level brings a new tier. On a tie, or with nothing logged in the 90 days, the title stays. Without a title yet, a tie goes to the one logged last, and with nothing in the 90 days every log counts.
  - A new title or tier gets a moment (TITLE_CHANGED). With a level-up, it shows on that screen instead.
- **Recaps:** one at Level 10 (everything since the start) and one at Level 20 (everything since the last recap), with the title, quests completed, time logged, top 3 slotted skills by mastery XP earned, longest main streak and attribute levels gained.
  - Each is saved once (`LevelRecap`) and never changes. `coversThrough` is where the next one starts. A character past Level 20 without one gets a single recap of everything (decided 12/28/2026).
  - The level-up screen's button opens it (RECAP_READY), before the level-up's smaller cards. Otherwise it opens at the next visit, until the player closes it (`openedAt`, `POST /api/recaps`). It stays on the Achievements tab.
- Both wait while the question about yesterday is unanswered, so what's logged for it counts.
- **In code:** rules are in `game/titles.ts` and `game/recaps.ts`. `settleTitleAndRecap` (`services/titles.ts`) runs at the end of every sheet load that can show moments, so new ways to level up need nothing extra. Screens are in `Recap.tsx`.

### Kren's Codex and the Elite introduction (`docs/LEVEL_UNLOCKS.md`; `docs/QUEST_SYSTEM.md`)
- **The Codex** (`/codex`, from the Character tab) lists the open entries: one opens at each level from 5 to 12 and stays open. The texts are `CODEX_ENTRIES` in `config.ts`, approved as written in the doc. Change them there only after the doc changes.
- **Level 5's screen** shows the first entry in full, then names Elite quests. Later levels name their entry by title, and so does the next unlock.
- **A character already past Level 5** when this went live gets the first entry in a moment (CODEX_OPENED), once, after the question about yesterday (`Character.codexShownAt`).
- **The Elite introduction** shows once (`Character.eliteGuideSeenAt`), on the quest log only, after the morning's questions, the news and the walkthrough on modifying quests. Characters already at Level 5 or higher get it too (decided 12/28/2026).
- **In code:** `openCodexEntries` (`game/slots.ts`), `settleCodex` (`services/codex.ts`), `finishQuestGuide` (`services/quests.ts`), `Codex.tsx`, `CodexScreen.tsx` and `EliteGuide` (`QuestGuide.tsx`).

### Daily focus (`docs/LEVEL_UNLOCKS.md`)
- From Level 7, the player can choose up to 3 active quests (Standard or Elite) as the day's focus. It pays no XP and changes nothing about the quests.
- **The morning question** is the last one: after yesterday, news and a waiting recap, and the sleep check-in. It opens at 3:00 AM, can be skipped, and isn't asked when the player already chose a focus that day.
  - With nothing to ask about at the day's first visit (no active quests, or below Level 7), it's settled for the day, so it never pops up later (`Character.focusSettledOn`, decided 12/28/2026).
- **The quest log** shows the focus on top, and it can be chosen, changed or cleared there until midnight. A new choice replaces the unfinished ones.
- **A finished quest keeps its place** for the day, marked Done (decided 12/28/2026). One that's dropped, swapped, expired or closed leaves the focus: only quests that are ACTIVE or COMPLETED are read from `FocusQuest`. An undone one is back as not done.
- **Can't be chosen:** a quest waiting for its upgrade answer, or an Elite quest whose time is up.
- **In the day recap** (End the day), each focus quest is finished, moved forward, resting or not started, as that day left it. Resting is a quest with progress that didn't move that day (decided 12/28/2026). Part of an Elite session counts as moving forward.
- Refused with `FOCUS_LOCKED` (below Level 7), `FOCUS_FULL` or `QUEST_NOT_FOUND`.
- **In code:** rules are in `game/focus.ts`, the service is `services/focus.ts` (`POST /api/focus`, `loadFocusResults` for the recap), and the screens are in `DailyFocus.tsx`.

### Skill upkeep (`docs/LEVEL_UNLOCKS.md`; `docs/ATTRIBUTES.md`, Decay and Recovery)
- From Level 13, attributes and the mastery of skills in a slot fade when they go unused. The numbers are `SKILL_UPKEEP` in `config.ts`.
- **Losing:** 2% of what's left (1% for the Knowledge attribute) once 14 full game days have passed, then every 7. Never below 75% of the best. Passed-over dates aren't counted. Mastery XP stays whole, so a skill under 25 mastery XP doesn't fade.
- **The days start** at the last log for it, at Level 13 (`Character.upkeepStartsOn`, set at the first visit from then on), or when the skill was put in its slot (`SkillStay`), whichever is latest. Any log counts, even one that paid nothing. For Sleep, only a check-in of Decent or better.
- **A loss waits** until the day before it has closed and the question about that day is answered, like streak news.
- **Coming back:** below its best, what a log earns for it counts double up to the best, after buffs and reductions. Character XP is never doubled.
- **Never saved:** `CharacterSkill.totalXp` and `AttributeCredit.points` are what logs earned, before fading and doubling. Never show them or compare levels with them: use `loadMastery` or `loadAttributeUpkeep`, which work out the total and the best from them day by day. So a log added, changed or deleted later works the fading out again.
- **A log action** loads the mastery (`masteryNow`) before its change is saved, and passes it to `settleDay`, which compares it with the mastery after, at the same moment.
- **Shown:** one line under the skill or attribute (`upkeepLine`): a warning from 3 days before the first loss, then "Resting" or "On its way back" with its best. Fading opens no pop-up. A level won back shows MASTERY_RESTORED or ATTRIBUTE_RESTORED; SKILL_LEVEL_UP and ATTRIBUTE_LEVEL_UP are only for a new best (decided 12/28/2026).
- **Uses the best:** mastery achievements and recaps. Titles go by what logs earned, before doubling. A faded attribute's lower level sets its optimal load.
- A skill out of its slot doesn't fade. Its logs count double out of sight while it's below its best.
- **In code:** rules are in `game/upkeep.ts`, the service is `services/upkeep.ts`, and the texts are in `lib/upkeep.ts`.

### Skills and mastery (`docs/CHARACTER_AND_MASTERY.md`, `docs/SKILL_PROGRESSION.md`, `docs/XP_TABLES.md`)
- Skills have **mastery**, not levels: "Climbing, Mastery 7", "Mastery up", "mastery XP". Code and database names (`skillXp`, `SKILL_LEVEL_UP`) can stay. The tier names (Beginner to Master) stay.
- Character creation picks 1 to 5 starter skills from any categories. Empty skill slots stay open, and the player fills them whenever they're ready.
- A skill reaches Mastery 1 with its first log, and that log's mastery XP counts toward Mastery 2. Mastery 1 comes from its earliest remaining log, slotted or not.
- For Mastery 2 and up, mastery XP for that mastery = 15 × 1.1^(M − 2), rounded half up. The cap is Mastery 50.
- **Hidden mastery (Q7):** every log earns mastery XP for its skill, slotted or not, with the usual limits and diminishing returns. While a skill isn't in a slot, nothing about its mastery shows (the server sends 0), it counts toward no achievement, and a correction that lowers it gives no warning. Activity and skill names are shown as normal.
  - **Slotting a skill** shows everything it has earned in one moment (MASTERY_REVEALED), with the mastery achievements it already qualifies for. A level-up follows it. A skill with no logs shows nothing.
  - `CharacterSkill.firstSlottedAt` is when a skill was first put in a slot. Achievements count only skills that have it.
  - **Backfill:** a character with `masteryBackfilledAt` empty (one from before Q7) gets the mastery XP of its past unslotted logs at its next sheet load. Skills in a slot show theirs in one moment; character XP doesn't change. `ActivityLog.skillSlotted` is read only for this, and new logs don't set it.
  - In code: `unpaidMastery` (`game/rewards.ts`), `revealMastery` and `backfillMastery` (`services/mastery.ts`).
- **Swapping a skill (R10.1):** the skill in a slot can be swapped for any that isn't in one, at any level (`swapSlotSkill`, `PATCH /api/skill-slots`). The app asks to confirm.
  - Each slot can be swapped again 14 game days after its last swap (`SkillSlot.lastSwappedOn`): swapped on the 1st, it opens as the 15th begins. Filling an empty slot doesn't count, so a slot's first swap is always open. A swap too soon is refused with the date (409 `SWAPPED_RECENTLY`). There's no free period for new players (decided 12/28/2026).
  - **The old skill** keeps its mastery XP out of sight and still earns from logs. `CharacterSkill.xpWhenItLeft` is what it had when it left. It counts toward achievements with that until it's back in a slot (decided 12/28/2026), when MASTERY_REVEALED (`returning`) shows what it earned while away. A deleted log can lower `xpWhenItLeft`; new logs never raise it.
  - **Its quests and cards** (`replaceSkillCards`, `services/offers.ts`): active quests stay. Offers created from it go away, and a slot without Random cards gets some. Any other unpicked card for it, by what the card asks for now, is replaced from the same place as its offer's others, so an attribute's offer stays that attribute's (decided 12/28/2026). None of the new cards is for the old skill. No reroll is used, and rarity caps stay.
  - Its activities that wait to be chosen stay chosen.
- **Suggestions (R10.1):** an empty slot and the swap form suggest up to 3 skills that aren't in a slot, by number of logs in the last 90 days (ties: logged last). Sleep check-ins aren't logs.
  - In code: `game/skillSwaps.ts`, `services/skillSlots.ts`, `suggestedSkills` (`services/skills.ts`), `SkillSlotForm.tsx`.

### Attributes and load pools (`docs/ATTRIBUTES.md`; `docs/QUEST_SYSTEM.md`, Diminishing Returns)
- **Load:** attribute points (Light 1, Moderate 2, Heavy 3) × amount ÷ the version's default amount. A day's logs for an attribute add up.
  - **More never counts for less (Q2b):** when the amount picks the version, a log below the next version's default has at most that version's points: Light stops at 2, Moderate at 3 (29 and 30 push-ups are both 2). Credit already saved stays until its day is credited again.
- **Optimal load:** 1, 2, 3 or 4, from attribute levels 1, 5, 10 and 15. Strength and Endurance start at 1, 2 or 3 from the intake's training frequency, until their own level gives more.
- **Age** (Strength, Endurance, Dexterity) multiplies the optimal load when measuring how full a day is: 1 under 35, 0.9 from 35, 0.8 from 50, 0.7 from 65. Credited points use the unadjusted optimal load. No answers: no adjustment, and a starting optimal load of 1.
- **Daily credit:** full up to the optimal load, half to 2 times it, a quarter to 3 times, then nothing. Well-Paced (1 to 1.5 times) adds 20% of the optimal load.
- **Attribute level:** 1 to 20, from total credited points. Level L to L + 1 costs (2L + 1) × the level band's optimal load.
- **What counts:** every log that isn't deleted, whether or not its skill is slotted or it gave XP. Vitality's activities earn nothing.
- **Each log keeps its attribute (Q2):** `ActivityLog.attribute` is what the activity built when it was logged, and loads and credit use it, never the activity's current one. So stretching, yoga and foam rolling, which moved to Recovery, keep the Dexterity they had credited, even if an old day is credited again.
- **Crediting:** each game date's load and points are saved per attribute (`AttributeCredit`) and never added to. When a day's logs change, that day is credited again from its logs, then every later day in order, because a day uses the level the attribute had at its start. A changed training answer credits today again. A correction can lower an attribute.
- **Backfill:** a character with `attributesBackfilledAt` empty (one from before R5.3) gets all its past days credited at its next sheet load, shown as one moment.
- **Shown:** the Character tab shows the six attributes with a bar. A tap opens "Strength 4 in about 3 sessions" and one line from the last 30 days of logs. Describe what the player did, never who they are. Some attributes share a name with a skill (Strength, Endurance), so say "Attribute up".
- **Pools:** Physical (Strength, Endurance, Dexterity), Mental (Knowledge, Focus, Charisma) and Recovery (Vitality's activities; never fills). A pool's fill is its load ÷ the highest adjusted optimal load among its attributes.
- **Diminishing returns:** XP pays 100% under a fill of 1, 50% under 2, 25% under 3, then 10%.
  - **Logs:** character and mastery XP are multiplied by the average of the bands the log's load covers and rounded, before the 2-log limit and the 15 XP cap. Log XP is flat per log, so splitting a session keeps the reduction the same, not the XP (decided 12/13/2026).
  - **Log XP sticks (Q1):** a new log works out only its own XP, from what the day's other logs were already paid. Logs already saved keep theirs, even if a training answer changed in between. A correction or delete works out that log and the day's later ones again, in the order they were made; earlier logs keep theirs. Late-night logs and logs for an earlier day follow the same rule. In code: `payOrder` and `recalculateDay` (`game/rewards.ts`). Attribute credit is different: the whole day is still credited again.
  - **Quests:** the band the pool is in on the game date the completing log counts for, leaving out the quest's own logs. Set at completion: later corrections never change that band (only the buffs, below), unless one undoes the quest and it's completed again.
  - **What was paid:** `Quest.xpReward` is the card's XP. The `XpLog` entry (the latest, if an edit undid the quest) is what it paid, and that's what screens show (`xpPaid`).
  - The day's logs, or a quest's moment, say in one gentle line when XP was reduced (`reducedPool`).
- **Room check:** no Standard card is dealt or rerolled in for a pool at a fill of 1 or more today, before the usual card order. Cards already dealt stay.
- **Smaller offers (decided 12/13/2026):** with the Physical and Mental pools both full, only the Recovery activities are left (23, and 16 of them before any waiting one is chosen). When they run short an offer has 1 or 2 cards. With none left, the slot stays empty with a short message, and the next sheet load that finds something to deal fills it (a new day always does).
- **In code:** rules are in `game/attributes.ts`, the service is `services/attributes.ts` (`creditAttributes` runs inside `settleDay`; `loadDayPools` gives a day's logs and optimal loads; `fullPoolsToday` is the room check). Sums are rounded only for results and when compared with a limit (`settle`), so ten 3-minute logs count as a full 30 minutes.

### Buffs and debuffs (`docs/BUFFS_DEBUFFS.md`; `docs/ATTRIBUTES.md`, Overtraining)
Well Rested follows the sleep check-in (below).
- **The list** is `EFFECTS` in `config.ts`: 11 buffs and 2 debuffs, from Level 2. Most are earned by logs, through the catalog's `effect_rule`; Well Rested comes only from the sleep check-in, and Overtrained only from strain.
- **Worked out from the logs each time**, by when each was done, never added up, so adding, editing or deleting a log changes them. A log never gets the effects it earned, and neither does a quest it completes. The same buff starts again instead of stacking.
- **How long:** "rest of the day" ends with the game date. A 4-hour buff runs by the clock, past midnight too. A debuff lasts the whole next game day. A late-night log for the day before uses that day's effects.
- **Strength:** buffs add up to at most 25%, then debuffs come off. "Everything" is character and mastery XP from quests and logs; the rest change only mastery XP. Achievements and the check-in never change.
- **Order:** diminishing returns × effects, rounded once (`reducedXp`), then the daily limits.
- **Overtrained:** a day's strain (load × intensity score ÷ 5) for Strength, Endurance or Dexterity reaches 3 times its age-adjusted optimal load. The next day, each strained attribute also earns 25% fewer credited points.
- **A log for a day before yesterday** earns no effects and isn't changed by any.
- **Which logs can earn them:** `ActivityLog.earnsEffects`, set when a log is made: the player was Level 2 before it, and it isn't for a day before yesterday. It's false for every log from before R6.3, so the past starts nothing.
- **Paying (R7.1b):** a log keeps the multipliers it was paid with (`characterEffect`, `masteryEffect`, and `paidMultiplier` for diminishing returns). When a change alters the buffs or debuffs on logs done after it, those logs are paid again with the same diminishing returns, in the same transaction, the new day's included while a 4-hour buff ran past midnight. Their own `XpLog` entries follow.
  - A quest uses the effects that were active when the log that finished it was done (`Quest.finishedById`), and its XP is dated to that log's day. When they change, a completed quest is paid again, up or down, with the same pool share (`Quest.poolMultiplier`), and its `XpLog` entry follows (`repayQuests`, QUEST_XP_CHANGED). The app warns before lowering it. Quests completed before R7.1b keep what they paid.
- **Strain** is saved per day and attribute (`AttributeCredit.strain`). A day credited again uses the day before's strain, and passed-over dates are skipped.
- **Shown:** the Character tab lists active effects with the time left, and a tap shows what earned them. A log says when it starts a buff. The day recap lists what the day earned, its debuffs for the next day included. Below Level 2 the server sends `effects: null`.
- **In code:** `activeEffects`, `effectMultiplier`, `earnedEffects` and `startedBuffs` (`game/effects.ts`), strain rules in `game/attributes.ts`, loading in `services/effects.ts`, and paying in `settleDay` (`services/logs.ts`).

### Sleep check-in (`docs/SLEEP_SYSTEM.md`)
- From Level 2, the day's first visit from 3:00 AM on asks how they slept, after the daily login and any news: Rough, Decent, Good or Great. "Not now" puts the question away for the day (`Character.sleepSkippedOn`). The check-in stays on the Character tab until midnight.
- After a move west, it waits for 3:00 AM on the date the player is staying on.
- The app sends only the rating or a skip (`POST /api/sleep`), and the server sets the day. One check-in per character and game date (`SleepCheckIn`). Refused with `CHECK_IN_LOCKED` (Level 1) or `CHECK_IN_CLOSED` (before 3:00 AM).
- **Gives:** Well Rested (+5%, +10% or +15% on everything until midnight) and 5, 10 or 20 Sleep mastery XP, always in full. Rough gives nothing. The mastery is hidden until Sleep is in a slot.
- **Changing the rating** corrects the mastery XP to the new one, without a warning. The buff changes from then on: `SleepRatingChange` keeps every rating with its time, so a log worked out again uses the rating of when it was made.
- A check-in that pays mastery XP can start the Sleep skill (Mastery 1), like a log. So `firstLoggedAt` comes from `firstTrainedAt` (`services/mastery.ts`), never from logs alone.
- An achievement earned through a rating stays if the rating is lowered. Only log edits take achievements back.
- **In code:** rules in `game/sleep.ts`, the service in `services/sleep.ts`, ratings in `lib/sleep.ts`, screens in `SleepCheckIn.tsx`.

### Logging (`docs/ACTIVITY_CATALOG.md`)
- The player picks an activity and an amount. Reject amounts above the activity's `max_amount_per_log`.
- **The amount picks the version (Q2b)** when an activity's versions add up (`versions_differ_by` is AMOUNT) and each default amount is above the one before: the heaviest version whose default was reached, or Light below them all. Weight training (30, 45, 60): 44 minutes is Light, 45 Moderate, 60 Heavy.
  - The server ignores the version the app sends for these. The form's safety note follows the amount, from the `startsAt` amounts the server sends.
  - **The player never sees Light, Moderate or Heavy (R7.3b).** KIND activities, whose versions are different actions, ask which one was done, by name.
  - A corrected amount picks the version again. Logs already saved keep theirs until then. A changed quest card's target picks its version too (Modifying, below).
  - In code: `versionForAmount` and `versionsByAmount` (`game/versions.ts`), `activitiesToLog` (`services/logs.ts`).
- **One entry per activity (R7.3b):** search, quick picks and the category lists show each activity once, by its own name. For a KIND activity, the form opens on the action the search named, or else the one logged last. In code: `groupActivities` and `openingVersion` (`lib/activities.ts`).
- **The form's first amount (R7.3b):** the last one logged for the activity, or for the chosen action. The first time, it's the Light default, or the action's. Turn in starts with what the quest needs, and an edit with the log's own amount. The server sends `lastLogs` with the open days' logs. In code: `startingAmount` (`lib/activities.ts`), `loadLastLogs` (`services/activities.ts`).
- Each log gives the catalog row's `character_xp` and `skill_xp`, less when its load pool is full (Diminishing returns, above).
- Only the first 2 logs of each activity per game day give XP, counting all its versions together (its `activity_group`). Later logs still count toward quests.
- Character XP from logs is capped at 15 per game day.
- **Retired activities** (`active` FALSE: Sleep, Water on waking, Vegetables, Fruit, Protein, Whole grains and fiber, Cut sugar and Mindful eating) can't be logged, dealt, searched or shown as quick picks. Their logs and history stay. A night's sleep comes from the morning check-in.
- **Water is counted in cups** (`CUPS`, 8 oz). Amounts logged in liters were converted at 4.2 cups per liter.
- **When it was done (R7.1b):** every log has `doneAt`, the time the player finished, beside `loggedAt`, when it was logged. The form starts at Now, with This morning (9:00 AM), This afternoon (3:00 PM) and Another time; the first two show only once they've passed (`LOGGING` in `config.ts`). It's on the log screen, Turn in and the logout log.
  - The server takes a time in the current game day up to now, and until 3:00 AM one in the day that just ended, which decides the log's day without the late-night question. It refuses the rest (`TIME_IN_FUTURE`, `TIME_NOT_OPEN`).
  - **Two orders:** the 2-log limit, the 15 XP cap and diminishing returns go by `loggedAt`. Buffs, debuffs and quest progress go by `doneAt`, and logs are listed by it.
  - Adding a log never lowers what another log or a quest was paid. Extra XP from a buff fits in what's left of the cap.
  - Another day picks one of the 3 days before (Logging for another day, above). Logs from before R7.1b use the time they were made.
  - In code: `doneAtGameDate` and `dayTimes` (`game/gameDay.ts`), `DoneAtField.tsx`, `lib/doneAt.ts`.
- **Search ("Help me find it"):** exact alias matches first, with the alias shown, then name matches, then "Also known as" for parts of an alias. In code: `searchActivities` (`lib/search.ts`). The skill picker's search is separate.
- **Safety notes:** an activity with real physical risk has a `safetyNote`, shown on its quest card and on the log screen when it's picked. After it's logged, the take-care line follows (`TAKE_CARE_LINE`).
- **Names:** the catalog's are "Activity - version". The server sends what the player sees through `shownActivity` (`lib/format.ts`): "Run", or "Golf - Driving range" when versions are different actions, and the unit in the activity's own word (3 "meals"). Never send `activity.name` to a screen. Quests read as `whatToDo`: "Run for 30 minutes", "Water: 6 cups". Elite ones add `howOften`: "3 sessions, one a day".
- **The log screen (R11.2):** search, quick picks, the category lists, then the day's logs. The message after a log names it with its mastery XP, never its character XP.
- **Log cards (R11.2):** each log shows what it added to its attribute, a bar with the new part in a cream light, and any mastery it raised, but no XP. The day's XP from logs shows once, by the heading, with a line for each reason a log paid less.
  - **What a log added** is the day's credit with it, less the credit without it, in the order logged (`logCredits`, `game/attributes.ts`). The logs' shares add up to the day's credit. A log that added nothing says so in words, and Vitality's show no points.
  - "Mastery up" shows only for a skill in a slot, on the log that raised it when it was made (`masteryRise`, `gainsAsLogged`).
  - End the day uses the same cards. In code: `LogCard.tsx`, `lib/paidLess.ts`, `logViews` (`services/logs.ts`).
- **Quick picks:** 8 one-tap buttons. First the activities of the player's open quests, then the most logged (ties: most recent), then the catalog's default set.
- **Corrections (Q8):** tapping a log opens it for editing (`EditLog` in `Logbook.tsx`; `correctLog`, `services/logs.ts`).
  - The player can change a log's activity, action, amount or time, or delete it, from the current game day only, plus those of the day that just ended until 3:00 AM. A late log has 2 hours instead (Logging for another day, above). It keeps its game date, so a new time has to be on that day. The version works as it does for a new log.
  - Work out the log's XP and the day's later logs again afterwards (Log XP sticks, above), with the daily limits and quest progress. When only the time changed, no log is paid again: only what buffs did changes (`EFFECTS_ONLY`).
  - A correction never lowers the character level (the XP becomes owed). It can lower a skill's mastery, including back to "not started".
  - **Undoing a quest:** logs behind a completed quest aren't locked. After an edit, the quest is checked again with every log done since its pick. If it still reaches its target, nothing changes. If not, it's undone and what it paid is taken back. It returns to its slot with the progress it still has, and the slot's open cards are cleared. If a new quest was picked there, it's closed (status UNDONE). A quest for the same activity in another slot doesn't stop it from returning, and a log then counts toward both (R6.1).
  - **Achievements** the edit makes untrue are taken back with their XP: the quest, Two Roads and category kinds, and streak ones when a late log is changed or deleted, never level ones. They can be earned again.
  - **XP taken back** is an `XpLog` entry (`QUEST_UNDONE`, `ACHIEVEMENT_TAKEN_BACK`) with the original's source, `payout` number and game date. A quest completed again gets the next `payout`, so it pays once overall.
  - **The warning:** an edit that would lower shown mastery or what a completed quest paid, undo a quest, take back an achievement, or lower a streak or use a Grace (late logs only) is refused with 409 `EDIT_WARNING`, naming each with its XP, until it's sent again with `?confirm=true`. Nothing is saved before that.
  - **History:** `LogCorrection` keeps the old and new activity version, amount and time, and `CorrectionUndo` what the edit undid. The player never sees it.
  - In code: `settleEditedQuests` (`game/settle.ts`), `undoShortQuests` (`services/questProgress.ts`), `madeUntrue` (`game/achievements.ts`), `takeBackAchievements` (`services/achievements.ts`).

### Your own activities (`docs/ACTIVITY_CATALOG.md`)
- When nothing in the catalog fits, a player can create an activity, from Level 1, up to 10 at a time (`OWN_ACTIVITIES` in `config.ts`). Only they see it. "Not here? Create your own" opens the steps from the log, the logout log and a log's Change activity: "Is it one of these?", what kind of thing it is, what it's most like, then the details.
- **The app sends** only the name, the activity it's like (or a skill), another skill and EASIER, SAME or HARDER. The server works out the rest and drops anything else.
- **A copy** keeps the category, attribute, unit, XP, buffs, safety note and longest log of the activity it's like. Its skill can be another in the same category. Harder takes 25% off each version's amount and easier adds 25% (minutes to the nearest 5, other units to a whole number, halves up). A version that rounding would take to 0, or to the same as the one before it, keeps the normal amount.
- **Standard amounts:** for one like nothing in the catalog, or like an activity with separate actions. 15, 30 and 60 minutes, up to 240 a log, no buffs, any skill except Sleep. It trains the attribute most of the skill's activities train.
- **Daily limit** (`rewardGroup`): a copy shares the 2 rewarded logs a day with what it copies. All standard-amount ones for a skill share 2, changed, deleted or made again included.
- **Quests:** from Level 2, a Standard one for a flat 10 XP (`CardSource` kind OWN, `/create-quest?own=`). It's never dealt or Elite, because its rows have no quest types. Its logs move only its own quests (`logCountsToward`).
- **Saved as Activity rows** with `ownActivityId` and, for a copy, `likeGroup`. A new match, skill or difficulty makes new rows in a new `activityGroup` and retires the old ones, so old logs keep their worth. A new name goes on all of them. Compare `ownActivityId`, never the group, to tell whether two rows are the same activity.
- **Privacy:** any query that lists activities, or finds one by a code from the app, needs `visibleTo(characterId)` or `CATALOG_ONLY` (`services/catalog.ts`).
- **Names:** 1 to 40 characters on one line. None can match another of the player's, or the catalog's.
- **Settings** lists them, to rename, change or delete. Deleting hides one and frees its place and name; its logs stay. A quest for it is dropped after a warning (409 `OWN_QUEST_WARNING`, then `?confirm=true`), and so is one whose activity changes to another unit. Its unpicked cards go away.
- **Forged Weekly!:** a copy counts when what it copies does, and a standard one by its skill (`ACTIVE_DAY.ownSkills`).
- **In code:** rules are in `game/ownActivities.ts`, inputs in `lib/ownActivities.ts`, the service in `services/ownActivities.ts`, and the screens in `OwnActivityForm.tsx` and `YourActivities.tsx`. `closeMatches` (`lib/search.ts`) finds the close ones.

### Standard quests (`docs/QUEST_SYSTEM.md`)
- **Offers:**
  - An empty slot gets an offer of 3 cards, or 4 from Level 11 (`cardsPerOffer`), saved on the server. An offer already open keeps its 3 until fresh quests or a new offer.
  - Each card is one activity at its Light version: a catalog row whose `quest_types` includes `STANDARD`. The target is the row's `default_amount`. Sleep and naps are never dealt; activities that support sleep, such as the wind-down routine, can be (decided 12/15/2026).
  - Each card shows flavor text, its skill's name, and a character XP reward rolled at random from 10 to 25 when the card is dealt.
  - Cards come from the player's slotted skills first. If those can't fill the offer, the rest come from other skills in the same categories, then from the whole catalog.
  - **Waiting activities (Q4):** ones marked CHOSEN in `random_pool`, such as Physical therapy, are left out until the player has logged one or slotted its skill. What's chosen is saved in `ChosenActivity` when cards are dealt (`loadChosen`, `services/offers.ts`).
  - Each offer saves where it came from (`source`), and each card the game date it was dealt on (`QuestCard.dealtOn`). An open slot always has a Random offer when there's something to deal; offers from an attribute or a skill sit beside it. Every open offer stays, on later days too, until a card is picked in its slot or an undone quest returns there.
  - A card is never dealt for an activity that's already in an active quest (in any version) or in another open offer, and an offer never repeats an activity.
  - After a quest is completed, its activity is skipped in that slot's next offer.
  - An open card whose activity is retired is replaced at the next sheet load, without using a reroll (`replaceRetiredCards`), and can't be picked before that.
  - The room check can leave out a full load pool's activities, and make an offer smaller (Attributes and load pools, above).
- **Fresh quests (Q4):** the quest log asks "Want fresh quests for today?" once per game day, when an open slot has a card from an earlier day. It blocks nothing while it waits.
  - Yes replaces every card from an earlier day, in every slot, with activities that weren't on show, and fills up an offer that was dealt short. Cards from an attribute or a skill are asked about too, and their new cards come from the same attribute or skill, where another version of an activity can be new (R6.1). Cards dealt today (a rerolled one included) and active quests stay. With too little new to deal, the last older cards stay, so the three Tennis cards always do.
  - No keeps the cards, with any changes made to them. Either answer settles the day (`Character.freshQuestsAnsweredOn`); a second one is refused (409 `NO_QUESTION_WAITING`).
  - In code: `freshQuestsDue` and `dealFreshCards` (`game/quests.ts`), `answerFreshQuests` (`services/quests.ts`, `POST /api/quests/fresh`).
- **Rerolls (Q4):** each slot has 3 per game day, for any of its cards, counted in `SlotRerolls`. New cards in the slot don't bring them back; a new game day does. They follow the same order as dealing. The new card can't repeat the activity it replaced or any card on show, and its XP is rolled again. A reroll with nothing new to deal is refused and isn't used up.
- **Picking:** the picked card fills the slot. The slot's other cards are discarded, those from an attribute or a skill included. An activity can be in only one active quest at a time (apart from a quest that returns after a log edit), so a card for one that's already active is refused (409 `ACTIVITY_IN_USE`).
- **The quest log screen (R11.1):** a list with one row per slot, in groups that fold: Today's focus, Elite, Standard, then Completed (folded at first). A quest in the focus shows only there. A tapped row opens under the list, on the same page: its quest, or an open slot's cards and rerolls left ("Choose a new quest"). "4 / 6" is the slots in use of all quest slots. The total of completed quests shows there and on the character sheet (`questsCompleted`).
  - In code: `QuestLogScreen.tsx`, `QuestGroup.tsx` and `FocusGroup` (`DailyFocus.tsx`).
- **Which logs count:** only logs done after the pick (`doneAt`). The Turn in form says when a picked time is too early.
  - Same activity:
    - If `versions_differ_by` is AMOUNT, any version counts and adds its full amount.
    - If it's KIND, only the same version or a heavier one counts.
  - Other activities count only if all of these hold: same skill, same time unit (MINUTES or HOURS), and an `intensity_score` at least as high as the objective's.
  - COUNT, REPS, PAGES and CUPS objectives only accept the same activity.
  - Amounts beyond the target are dropped. One log can count toward several quests.
- **Completion:** as soon as the target is reached, grant the quest XP (after diminishing returns), write the `XpLog` entry and deal a new offer for that slot, all in one transaction. There's no daily limit on quests.
- **Turn in:** each active quest has a Turn in button. It opens the log screen with the quest's activity and the amount still needed filled in (`/log?activity=FIT_WALK_L&amount=10`), worked out on the server. The player can change it; the log is saved and checked like any other. The link only fills in the form: an unknown activity or a bad amount is ignored. `day=` with a listed day's id opens the form with that day picked.
- **Dropping (Q6):** any active quest can be dropped from the quest log, at any time and any level (`dropQuest`, `POST /api/quests/[id]/drop`). Its progress is lost and its slot gets fresh Random cards, which can include the dropped activity. Its logs, their XP and the day's modified-quest limit stay.
- **Stale quests (Q6):** a quest that hasn't moved for 3 game days (`STANDARD_QUESTS.staleAfterDays`) asks "Still on your path?" on its panel, with Keep and Swap (`answerStaleQuest`, `POST /api/quests/[id]/stale`).
  - The days count from its last progress, its pick or its last Keep, whichever is latest: last moved on Monday, it asks on Thursday from midnight. Passed-over dates don't count.
  - Last progress is the latest game date among the logs that count toward it (`Quest.lastProgressOn`), so a late-night log for yesterday counts as yesterday, and deleting a log can bring the question back.
  - Any progress clears the question. Keep starts the days again (`Quest.lastKeptOn`). Swap works like a drop.
  - It never blocks play, and an unanswered quest is kept. An answer when the question isn't waiting is refused (409 `NO_QUESTION_WAITING`).
  - Ended quests are saved as DROPPED or SWAPPED, with `droppedAt`. Either one caps the slot's upgrades (Elite quests and upgrades, below). The interest cost comes in R8.
  - In code: `isQuestStale` (`game/quests.ts`), `staleQuestIds` (`services/questProgress.ts`).
- **Flavor text:**
  - Each card gets one line, picked at random from the mentor lines for the card's category (`prisma/data/mentor_lines.csv`).
  - Lines are plain text with no fill-ins, because the card shows the objective separately.
  - New cards and rerolls use only FINAL lines (10 per mentor; the Hobbies mentor is Bard Wren). PLACEHOLDER lines stay in the database for cards already dealt.
  - A card changed to another category shows a line from that category's mentor (Modifying, below).

### Modifying and creating quests (`docs/QUEST_SYSTEM.md`, Choosing a Quest)
From Level 2 (`canModifyQuests`). A walkthrough shows once, the first time the player opens the quest log or creates a quest (`QuestGuide.tsx`, `Character.questGuideSeenAt`).
- **Modifying** (`changeCard`, `POST /api/offers/[id]/change`): until a card is picked, the player can change its activity and target as often as they like. No reroll is used.
  - Any active activity except sleep and naps, and none in an active quest or on another open card. A changed card's original quest stays reserved too, so Reset card always works.
  - **The target picks the version (R7.3b),** as an amount does for a log: a run raised to 60 minutes is Heavy, so it's sealed for a player with an exercise limitation. It goes from the Light default up to the activity's maximum per log. KIND activities ask which action instead, and its default is the lowest target. A new activity or action fills in its lowest target.
  - Any difference from the dealt card pays a flat 10 XP, worked out on the server. Reset card (`/reset`), or setting it back by hand, brings back the original quest, XP and mentor line.
  - **Mentor line (R6.1):** a card changed to another category gets a line from that category's mentor, and keeps it while it stays in that category. Within its original category it shows its original line. In code: `changedMentorLine` (`game/quests.ts`), `QuestCard.changedMentorLineId`, read through `mentorLineNow` (`services/offers.ts`).
  - `QuestCard` keeps the dealt quest and XP (`activity`, `targetAmount`, `xpReward`) and the change beside them (`changed...`, all null when it's as dealt). Read a card through `cardNow` (`services/offers.ts`).
  - One modified quest per activity per game day, counted at the pick, even if the quest is gone since (`modifiedGroupsOn`).
- **Creating a quest** (`createQuestCards`, `POST /api/quests/create`, `/create-quest`): tapping an attribute or a skill on the character sheet deals cards for the first open slot of the chosen kind.
  - **Which kind (R7.3):** with a Standard and an Elite slot both open, the character sheet offers both. With one open, only that kind. With none, it still offers a Standard quest, and the app says the quest log is full. Camping has only Elite quests, so it offers nothing until an Elite slot is open; one in its 3-day wait isn't. In code: `questKindsToCreate` (`game/elite.ts`).
  - An attribute deals activities that raise it, for rolled XP. A skill deals activities that train it, for a flat 10 XP. Neither uses the room check. When they run short, other versions of their activities fill the offer, lightest first.
  - One offer per attribute or skill at a time, for each kind of quest. Its cards stay from day to day, changes included, until they're picked, discarded or replaced (R6.1). Asking again brings back the cards already there, even if every one is blocked by an active quest.
  - Rerolls draw from the same attribute or skill and use the slot's rerolls.
  - Refused with `QUEST_LOG_FULL` (no open slot), `ALREADY_ON_QUEST` (no cards there yet, and all its activities are in active quests), `NO_NEW_CARD` (they're all on open cards already) or `NO_QUESTS_FOR_SKILL` (no quests of that kind, such as Standard ones for Camping).
- **Sealed cards** (`isSealed`): for a Yes to the exercise limitation, Heavy versions in Fitness or Sports, or that train Strength or Endurance. The card shows greyed out with a seal and its note, and can be rerolled or changed. It follows the card's current version and the current answer.
- **What a card says:** why it can't be picked (`pickBlock`, texts in `lib/quests.ts`), and that the quest will pay less when its load pool is already full today.
- **Choosing a waiting activity** (`random_pool` CHOSEN) also happens when a card is changed into it and picked.

### Elite quests and upgrades (`docs/QUEST_SYSTEM.md`; `docs/LEVEL_UNLOCKS.md`, Quest Upgrades)
All built (R7.1 to R7.4).
- **Slots:** 1 Elite slot from Level 5 and 2 from Level 20 (`eliteQuestSlots`), before the Standard ones on the quest log. They're numbered apart, so a slot is always a kind and a number. From Level 11, every offer deals 4 cards, Standard and Elite (`cardsPerOffer`).
- **Like Standard slots:** 3 rerolls a day, the fresh quests question, sealed cards and dropping. An activity can be in only one active quest across both kinds. Elite quests never go stale.
- **What an Elite quest asks for** comes from the catalog's `elite_target`: a number of sessions, or one project. Each activity has one Elite version, and the amount is that version's default.
  - **Sessions:** a session is a day whose qualifying logs reach the amount, and a day counts once. Which logs qualify is the same as for a Standard quest.
  - **Project:** adds up across days, in any version of its own activity, KIND ones included. Other activities for the same skill don't count (decided 12/25/2026).
- **Cards:** Random, attribute and skill offers in the usual order, with no room check. Random and attribute cards roll 50 to 150 XP; skill cards and modified cards pay a flat 50.
  - An offer is never filled with other versions. An attribute or a skill that runs short deals activities that show only on a Standard card (decided 12/25/2026).
  - Modify changes only the activity (`changeEliteCard`). The version and target come from the catalog, and a request for another is refused (`ACTIVITY_NOT_ALLOWED`, `TARGET_FIXED`). One modified quest per activity per game day, Standard and Elite together.
- **Timer:** 7 days, not counting the day of the pick. It counts from the answer when an upgrade was offered. Picked on a Friday, it ends when the next Friday closes at 3:00 AM (`Quest.endsOn`), but it waits until midnight for logs from the 3 days before (Logging for another day, above). The next sheet load ends it (EXPIRED, `expireEliteQuests`) with no penalty and deals new cards.
- **Wait:** a completed quest's slot gets new cards 3 game days later (Monday to Thursday). It counts from the game date of the log that finished it (`Quest.nextCardsOn`), and until then the slot shows the date. Dropped and expired quests don't start the wait. Undoing a quest cancels it, and the quest returns with its time left. Neither date moves when a time zone change skips a date (decided 12/25/2026).
- **Pay** (`questXp`): base XP × rarity × diminishing returns × effects, rounded once. Elite quests skip diminishing returns.
- **In code:** `game/settle.ts` settles both kinds after a log or an edit. `QuestObjective.sessions` is null for a Standard quest or a project. Progress rows hold only full sessions, so a day that's short comes from the logs (`eliteQuestStates`). Slots are dealt by `dealMissingOffers`, and the sheet sends `eliteSlots`.
- **Upgrade roll:** once, as a card is picked, from Level 10 (`UPGRADE_ODDS`). Modified quests get none.
- **The answer is part of accepting (decided 12/26/2026):** the app asks straight away, and the question can't be put away. Closing the app brings it back on the quest log, after the morning's questions and news.
  - While it waits (`Quest.upgradeOffer`), the quest hasn't started: no log counts toward it, it can't be dropped (409 `UPGRADE_WAITING`), and it never goes stale or runs out. Its slot and activity are taken. The sheet sends `upgrade` for the slot instead of `quest`.
  - Accept or keep, the quest starts then: `pickedAt`, `pickedOn` and an Elite quest's `endsOn` are set at the answer. A second answer is refused (409 `NO_QUESTION_WAITING`).
  - The app sends only ACCEPT or KEEP. In code: `rollQuestUpgrade` and `waitingUpgrade` (`services/upgrades.ts`), `answerUpgrade` (`services/quests.ts`), `UpgradeQuestion.tsx`.
- **What a rarity does** (`RARITY_RULES`): Uncommon ×1.5, Rare ×2 and Epic ×3 XP.
  - Standard: the Moderate version, the Heavy one, then the Heavy one with twice the target. A card that's already as heavy keeps its version and target.
  - Elite: 1 related activity, 2, then 2 with every objective one version heavier (Heavy stays Heavy). Each is one session of its Light version. They're picked at random from the catalog's list, and ones that wait to be chosen only fill in.
  - A quest's objectives are ordered by `QuestObjective.position`: 0 is its own activity, which names the quest and decides its category. The rest are related ones.
  - No card is newly dealt for a related activity while the quest is active, but one already on show can be picked. One log then counts toward both (decided 12/26/2026).
  - Rarity shows as its name in its color: grey, green, blue or purple. The upgrade question gives the greater quest an edge in it too. An undone quest returns with its rarity.
  - Turn in fills in at most one log's maximum.
- **Stepping down:** an upgrade is offered at the highest rarity that the slot's cap allows and that needs no sealed version, or not at all. The same functions check it again when it's shown and accepted, so it can step down while it waits, but never up.
- **Slot cap** (`slotRarityCap`): the lowest rarity dropped or swapped there since a quest was last completed. A quest that ran out of time neither sets nor lifts it, and neither does one dropped before R7.4 (`Quest.capsSlot`).
- **Stale:** Rare and Epic Standard quests get 7 game days instead of 3.

### Streaks (`docs/STREAK_SYSTEM.md`)
- Rules are in `src/server/game/streaks.ts`. The service is `src/server/services/streaks.ts`.
- **Judging:** at the first request after a day closes at 3:00 AM (wherever the character sheet loads), every closed day since the last one judged is judged in one locked transaction, with one `StreakPeriod` row per day. Yesterday waits while the question about it is unanswered. Today is never judged, so the count goes up when a day is judged, not when it's logged. A character with no streak record is judged from its first log, and that first judging shows no moments.
- **Named streaks (R6.5):** they follow the same rules as the main streak, each with its own count, personal best and Grace. Achievements follow only the main streak.
  - **Well Rested!:** a check-in of Decent or better marks the day. It counts from the first check-in. A Rough day and a day with no check-in are misses, and a check-in can't be filled in later.
  - **Forged Weekly!:** a week, Monday to Sunday, with 3 or more active days (R12.1; gym sessions before that). A day is active once its physical logs add up to 5 minutes, or one activity without minutes adds up to its smallest version (10 push-ups, 5 pull-ups, 15 squats, 1 camping trip). Physical is all of Fitness and Sports, plus camping, gardening and paddling (`ACTIVE_DAY` in `config.ts`, `isPhysical` and `activeDates` in `game/streaks.ts`). A week is judged once its Sunday closes, at 3:00 AM on Monday, and saved under its Monday. It's hidden until the first week with 3 has been judged, and counts from that week, past weeks included. A date passed over inside a week changes nothing else about the week.
  - A log for an earlier day, or deleting one, judges that day's week again, but only if it changes whether the week has 3 active days (`isForgedWeek`). So a week judged by the old gym rule keeps its result.
  - The Character tab shows the main streak at the top and each named streak the player has in a card below (`namedStreaks` on the sheet), with "2 of 3 this week" for Forged Weekly!. The daily login names the ones running.
  - In code: the list is `STREAKS` in `config.ts`. `firstPeriod` and `markedPeriods` (`services/streaks.ts`) say where each starts and what marks it, and `judgeStreaks` judges them all.
- **Moments:** the request that judges days returns STREAK_GRACE_USED, STREAK_GRACE_EARNED and STREAK_BROKEN, shown as one moment that sums them up, for every streak judged. Today's first log returns STREAK_DAY_MARKED, shown as a short note.
- A game day with at least one log is **marked**: the count and the progress toward the next Grace go up by 1. Two logs in a day still give one mark.
- **Ilyra's Grace:** marks needed for the next Grace depend on the Grace held: 3, 6, 12, 21, 33, 48, then 3 more per step (66, 87, 111). No cap.
- A day with no log uses a Grace automatically if one is held. That day keeps the streak alive but adds nothing to the count or the progress, and resets nothing.
- Using a Grace lowers the requirement to match the Grace now held. If the progress already meets it, a Grace is earned straight away. Progress beyond a requirement carries over.
- A day with no log and no Grace ends the streak: the count and progress go back to 0, and the personal best stays. Nothing else is lost.

### Daily login (R11.5 and R13.5 in the spec; `docs/STREAK_SYSTEM.md`, Display)
- The first visit of each game day, from 3:00 AM on, opens on the closed guild doors with "Tap to enter". Behind them is the login screen, a painted valley with the avatar in it: the streak fire, the main streak's count, the days until the fire grows, the named streaks that are running and "Begin the day". It comes after the question about yesterday and the journey of a day that ended by itself, before everything else, and starts on a character's second day.
- **It earns nothing and never marks a day.** The tap that opens the doors saves only its game date (`Character.loginShownOn`, `POST /api/day/begin`, no body), so they show once a day on every device. The screen behind them stays until Begin the day (`enteredOn` and `begunOn`, `GameState.tsx`).
- **The doors** take 3 seconds to open, with their sound and the song from the same tap. "Tap to enter" waits for every picture, up to 8 seconds; without them, and with reduced motion, the tap opens the doors at once.
- **Day or night** follows the device's clock when the doors come up, with the same hours as the sounds outdoors (`isNight`).
- **The scene** is as big as it takes to cover the screen, and its places are utilities in `globals.css` (`scene-...`, `valley-...`, `door-fire`). It moves up when the words below need the room, which includes the song's Stop button while Music is on.
- **The fire** grows at 3, 7, 30 and 100 days (`STREAK_FIRE`) and is unlit with no streak. The first log then lights the small flame straight away, though the count goes up only when the day is judged. The character sheet shows a small drawn flame of the same size (`StreakFlame`).
- **In code:** rules are in `game/dailyLogin.ts`, the service is `services/dailyLogin.ts` (`loginDue` and `fire` on the sheet), and the screen is `DailyLogin.tsx`. When each part of the doors moves is in `lib/guildDoors.ts` (tested), and they're drawn in `ui/GuildDoors.tsx`, the fire in `ui/StreakFire.tsx` and the avatar in `ui/Scene.tsx`.

### Guild hall (R13.6 in the spec; `docs/ACHIEVEMENT_SYSTEM.md`, `docs/ATTRIBUTES.md`)
- End the day's close leads there ("Enter the guild hall", then "Rest well"): by the day's journey (below), or straight through the evening doors when nothing was logged. With reduced motion the hall shows at once. The Achievements tab's "The guild hall" row opens it any time at `/hall`, without the doors, and its button goes back. It earns and changes nothing, and the app sends nothing.
- **The doors** are always the night ones, with `doors-evening.mp3`. They open by themselves (`byThemselves`), because the tap on the close's button is theirs.
- **The shelf** holds the 7 newest achievements: the newest on the mantel, then the top shelf from left to right, then the lower one. One on a shelf stands in the middle, two stand left and right. Each is the trophy for its kind (`trophyOf`) with its title. The mantel says "New today: " when it was earned that day, by its date in the player's time zone.
- **The orbs**, one for each of the six attributes, glow in 7 steps for 0, 1, 2, 3, 4, 5 to 6 and 7 or more days trained of the last 14. A day counts once if it earned the attribute any points, and the last of the 14 is today, or the day being ended. Vitality has no orb. Each can be read out with its days, and nothing on the screen shows the number.
- **All six at step 4 or more** make the hearth burn white-gold. The login's fire never changes with it.
- **Short screens:** the hall scrolls behind its button, and starts a little lower so that the orbs show at once.
- **In code:** rules are in `game/hall.ts` and `GUILD_HALL` (`config.ts`), the service is `services/hall.ts` (`GET /api/hall`, and `hall` with `POST /api/day/end`), the places in the painting are in `lib/guildHall.ts` (tested) and `globals.css` (`hall-...`, `orb`, `trophy-...`), and the screens are `GuildHall.tsx` and `HallScreen.tsx`.

### The day's journey (R13.7 in the spec; `docs/LOGOUT_RITUAL.md`)
- One orb of glass passes the day's activities from dawn to night, each a light where its time was, and takes their colors in. Then the evening doors open, and it flies into the hall and splits into the six orbs. It takes about 11 seconds, however much was logged. A tap or the Escape key skips to the hall.
- **Each light** is brighter the more the log added to its attribute. Vitality's are grey. Late-night logs come last. What one activity brought (finished quests, level-ups, achievements) is one burst on that activity's card. Those that came from no activity aren't shown.
- **It earns and changes nothing,** and is worked out from the saved logs each time, never saved.
- **When it plays:**
  - After "The day is done", each time a day with logs is ended.
  - A day that ended by itself plays once, at the next visit from 3:00 AM on: after the question about yesterday, before the morning doors, which "To the new day" leads to. It's the last day with a log, however long ago (decided 1/2/2027).
  - "See your day again" in the hall, until the next day ends.
  - Never with nothing logged or with reduced motion.
- `Character.journeyShownOn` is the last game date a morning opened with one. The app marks it as it starts (`POST /api/day/journey`, no body).
- **In code:** rules are in `game/journey.ts`, the service is `services/journey.ts` (`journeyDue` on the sheet, `journey` with `GET /api/hall` and `POST /api/day/end`), its timing and places are in `lib/journey.ts` (tested), the drawing is a canvas in `journeyPainter.ts`, and the screens are `DayJourney.tsx` and `MorningJourney.tsx`.

### Achievements (`docs/ACHIEVEMENT_SYSTEM.md`, `docs/XP_TABLES.md`)
- The catalog is `ACHIEVEMENTS` in `config.ts` (34 achievements, not a CSV). The seed validates it and upserts each row by code. Codes are database keys: never change one once it's live.
- Each has a kind (CHARACTER_LEVEL, STREAK, STREAK_COMEBACK, QUESTS_COMPLETED, BOTH_QUEST_PATHS, CATEGORY_FIRST_QUEST, CATEGORY_MASTERY), a target, a category for the two category kinds, and `hidden` (Comeback Story only). Level achievements give no XP.
- Rules are in `src/server/game/achievements.ts`: progress in each achievement's own terms (level, streak days, quests, mastery), what's newly earned, and the tab's order.
- Streak achievements are earned by the personal best; their bars follow the current streak. Comeback Story needs a streak of at least 1 day to have ended first, and Grace days pause a streak. Mastery achievements use the best skill in the category that has ever been in a slot. One that has left its slot counts with the mastery it had then (`countedMastery`, decided 12/28/2026).
- Two Roads needs one completed quest taken as dealt and one modified. A quest is modified when its card was changed; quests from before Q5 and unchanged skill cards count as dealt.
- A character holds each achievement at most once. Only a log edit can take one back, with its XP (Corrections, above). Earning it again is a new unlock with a new date.
- **Unlocking:** checked after every log action and at the day change (once streak days are judged), in the same locked transaction. Achievements that pay XP come first; their XP joins the event's other XP before the one level-up check, then level achievements are checked for the level reached. Each unlock gets an `XpLog` entry (none for 0 XP), with the unlock's own id as its source. Challenge Accepted unlocks the same way as the rest.
- **Achievements tab:** the server sends the board (`loadAchievementsView`): started achievements, closest to finished first, with each one's numbers in its own terms, and earned ones newest first. The tab shows the last 3 earned (with dates) and the 3 started closest to finished, with "See all" for both full lists. Earned ones carry a red wax seal. Started ones have a dark, unlit medallion and a slim, muted bar in the stone of what they count (`emblemOf`), and show only the title; a tap shows the description, XP and "7/10".
- **Backfill:** a character with `achievementsBackfilledAt` empty (one that existed before R3) gets everything it already qualifies for at its next sheet load, shown as one moment. New characters start with it set.

### Music and sound (R12.4 in the spec)
- **The opening song** starts on the tap that opens the guild doors and plays to its end over every screen. "Stop the song" ends it. It never starts again that day, because the doors don't come back.
- **Backgrounds:** outdoors on the character sheet, End the day and the Codex, with night from 7:00 PM to 5:00 AM by the device's clock. A library on the quest log and Create a quest. The other screens are quiet.
- **Effects:** a finished quest with its seal, a level-up with its burst of light, an achievement as its card opens, and a soft one for a new log whose attribute bar fills. The soft one gives way to a bigger one from the same log. One effect plays at a time, and the one before fades out. Ordinary taps have none. An edited log has none either.
- **The doors' sound** follows the switch for sound effects. It's left out if it isn't ready within 0.3 seconds, because it has to land with the doors (`playDoors`). The morning and the evening have their own (`DOORS`). The journey's bursts have no sound.
- **Nothing before the first tap** of a visit: an effect from before it is dropped. A sound that can't load is left out, with no error.
- **Settings** has a switch each for music, background sound and sound effects, all on at first, and two for pages (Turning pages, below). Each device remembers its own (`questing-rl:sound:...`), and nothing is sent to the server.
- Everything pauses while the app is hidden. Reduced motion doesn't change sound.
- **Files** play at full volume, as they are. A new one goes in `round-12-sounds/` with its source and license in the README, then in `public/sounds/`.
- A dialog or full screen needs `clear-of-song`, which leaves room for the Stop button.
- **In code:** what plays when is in `lib/sound.ts`, the player in `lib/soundPlayer.ts` (Web Audio, tested with a stand-in), the app's one player in `sounds.ts`, and the Stop button and switches in `Sound.tsx`.

### Turning pages (R13.4 in the spec)
- A tap on another of the four bottom tabs turns a page over the whole screen, the bar included: forward to a later tab, back to an earlier one. It takes 0.9 seconds. Nothing else turns one: not the character sheet's headings, a button or link inside a screen, or the phone's back button, which also ends a turn at once.
- **The new screen opens underneath** as the page starts to turn, so it's ready when the page lands. A screen that isn't there yet leaves a blank page, then its loading line. Those lines are `Loading`, which the page watches for.
- **Taps:** one on the bar during a turn hurries the turn along, then goes to the last tab tapped. One on the screen does nothing until the page lands.
- **The page is a copy** of what can be seen, cut into strips. It leaves out ids, names and anything outside its strip, so it's only a picture. An open dialog is left out too.
- **Sound and buzz:** the page's sound starts with the turn, and a 14 ms buzz comes as it lands, where the phone can.
- **Settings** has Turn pages and Page sound, both on at first and kept on the device (`questing-rl:turn-pages`, `questing-rl:sound:page`). Page sound doesn't follow the switch for sound effects. With Turn pages off, or with reduced motion, tabs switch at once with no sound or buzz.
- **In code:** its timing and shape are in `lib/pageTurn.ts` (tested), the drawing in `pageTurner.ts`, its looks in `globals.css` (`turn-...`), and when it turns in `TabBar.tsx`.

## Catalog data

- **Source:** the `[DATA_SCHEMAS]ACTIVITY_CATALOG` Google Sheet, Activities tab, exported to `prisma/data/activities.csv` and loaded by the seed.
- **Columns used so far:** `code`, `activity_group`, `name`, `intensity`, `category`, `specialization`, `primary_skill`, `unit`, `default_amount`, `max_amount_per_log`, `aliases`, `character_xp`, `skill_xp`, `intensity_score`, `attribute`, `attribute_points`, `quest_types`, `elite_target`, `related_activities`, `versions_differ_by`, `random_pool`, `safety_note`, `default_quick_pick`, `active`, `effect_rule`.
- **`random_pool`:** EVERYONE or CHOSEN (waits to be chosen).
- **`safety_note`:** empty for an activity without real physical risk.
- **`effect_rule`:** the buffs and debuffs a log can earn, as JSON: `[{"buff": "Hydrated", "dailyMin": 6}]`. `min` is for one log, `dailyMin` for the game day's logs together. An unknown name stops the seed; retired rows are skipped.
- **`quest_types`:** a comma-separated list such as `STANDARD, ELITE`. Trim the spaces. An empty value means the activity is never a quest.
- **`elite_target`:** "1 session", "1 project" or 2 to 7 sessions, such as "3 sessions". Every active Elite activity needs one, or the seed stops.
- **`related_activities`:** the activity groups an Elite upgrade can add, separated by semicolons. The seed stops on fewer than 2, or on one that isn't an active activity. In code: `pickRelatedActivities`.
- **Versions:** an activity's three versions share an `activity_group` and differ by `intensity` (LIGHT, MODERATE, HEAVY).
- **Mentor lines:** the MentorLines tab of the same sheet is exported to `prisma/data/mentor_lines.csv`. Columns: `line_id`, `category`, `speaker`, `line`, `status` (FINAL or PLACEHOLDER).

## Design docs

- `docs/` holds Markdown exports of the Google Drive design docs. `docs/README.md` lists each doc with its version and export date.
- Don't edit files in `docs/` here. Changes are made in Drive and exported again.
- If the code and a doc disagree, or a doc's version looks older than a rule you were told about, stop and ask.

## How to work here

- **Start every session by pulling.** Before anything else, run `git pull` so you have the latest docs and catalog data from GitHub (the weekly sync updates them). If the pull reports a conflict, stop and ask.
- **One milestone per branch.** Start each milestone on a new branch from an up-to-date `main`. The user opens and merges pull requests on GitHub themselves; give them the title and a description to paste. Give each branch one commit, with that whole description as its message: GitHub fills the pull request in from it, but only when there's a single commit.
- **Keep `PROGRESS.md` current.** Read it at the start of every session. When a milestone is done, or a session stops partway, update the milestone table, the next step, any open design questions and the session log, then commit it with the rest of the work.
- **Docs are the source of truth.** If something you need isn't in `docs/`, or two docs disagree, stop and ask. Don't invent game rules. Once a decision is made, note it in `PROGRESS.md` so the doc can be updated. Changes that only affect how the app looks or feels can be built without a doc change; note them in `PROGRESS.md`.
- **Stay inside the current round.** If a task seems to need something from a later round, ask first.
- **Work in small steps.** Before calling a step done, run `npm run lint`, `npm test` and `npm run build`, and check the change in the running app when it's visible there.
- **Tests:**
  - Every game rule gets unit tests.
  - Name tests after the test plan ID when one exists, for example `TC-QUEST-014: logs add up across activities`.
  - Use `docs/EXPLOIT_AND_ABUSE_CHECKLIST.md` for server-side checks.
- **Screens and the tab bar:** Character (`/`, with Skills and Achievements), Quests (`/quests`), Log (`/log`) and Settings (`/settings`) are the four tabs. A new signed-in screen needs a line in `TAB_OF_SCREEN` (`TabBar.tsx`) to show the bar. A screen drawn from the character sheet uses `SheetScreen`, which loads it and shows its moments and, when asked, the quest walkthrough.
- **Pages keep their state:** Next.js keeps a visited page alive in the background, so `useState` values survive leaving and coming back. A screen that should start fresh each visit is keyed by `useRouter().bfcacheId` (see `LogScreen.tsx`).
- **Schema changes:** edit `prisma/schema.prisma`, then run `npx prisma migrate dev --name <change>`. Never edit a migration that has already been applied. A migration that adds a column to existing rows must give them a sensible value.
- **Secrets:** keep them in `.env`, which is never committed. Keep `.env.example` up to date.
- **Styling:** build screens from the shared components in `src/app/_components/ui/` and the theme tokens (`bg-surface`, `text-accent`, `font-display` and so on). Never write a hex color, a font name or an arbitrary Tailwind value (`w-[13px]`) in a component; add a token to `globals.css` instead.
  - **The look (R13.1):** the black book, dark only. Grenze (`font-display`) is for headings, big numbers and main buttons, Barlow for the rest.
  - **Every screen is a `Page`:** near-black vellum with the gold border, which grows with a long page. On a big screen it keeps a phone's width.
  - **On a page, things are rows, not boxes.** `Card` is a row with a thin gold line under it, and a plain `Panel` is a form or details between two lines. Only something that waits for the player gets a box (`tone="accent"`), and the choices in a dialog (`FramedCard`). `Divider` goes between two parts of a page.
  - **Titles** in gold leaf: every `h1`, and `text-gold-leaf` for others.
  - **Stone:** a `tone-` class sets a color for text (`--tone`) and a polished stone for bars and medallions (`--stone`), one for each attribute, plus character XP. Vitality is grey.
  - **The pictures** in `public/book/` stay under 120 KB together, and a test fails on one the theme doesn't use. Words never go in a picture.
  - Headings that switch what's shown are `Tabs` with a `TabPanel` of the same `group`. The arrow keys move between them.
  - Softer text is `text-quiet`, never an opacity.
  - Text needs a contrast of 4.5:1 over the lightest spot of what it's on (`theme.test.ts` checks the theme's colors), anything tapped is at least 44 pixels (`min-h-touch`), and nothing is cut off at 320 pixels wide.
  - **Icons (R11.2):** never an emoji, which a test checks. `GameIcon` draws one by name from `ui/drawings.ts`, and `InlineIcon` one in a line of text. A new one is drawn in the same line style.
  - An activity's icon is its own or its specialization's, matched by activity group in `lib/activityArt.ts`, in its attribute's color (grey for Vitality). `ActivityBadge` and `AttributeBadge` show it on its stone (`Medallion` does for any other icon), and `ActivityIcon` and `AttributeIcon` on its own, in a button or a line. A skill's comes from `skillArt` (`game/ownActivities.ts`). A new specialization needs an icon there, or a test fails.
  - Rarity always shows its name beside its color. Google's sign-in button keeps Google's own dark style.
- **Player-facing text:**
  - Use the RPG voice: quest log, character sheet, adventurer. Never say "tasks" or "productivity".
  - Be encouraging and never shame the player. Misses are always handled gently.
  - "Level" is only the character's; skills have mastery.
  - **Say less (R11.6 in the spec):** every new line is short, a few words where it can be. A reason goes behind a tap on the line it explains, with the shared `Reason` component, never inside another button, a link or a `<summary>`.
  - A line that explains how something works shows in full the first time on each device, then short: `useFirstTime`, with its name in `lib/firstTime.ts`. Call it only where the line is on the screen.
  - Health and safety lines, privacy lines, warnings before something is deleted or taken back, and the connection error always show in full.
  - The approved lines are in the spec. Don't reword them, or shorten a line that isn't on the list, without asking.

## Glossary

- **Activity:** a catalog entry the player can log, such as `FIT_WALK_L`, the Short walk.
- **Own activity:** one the player created. A **copy** is like a catalog activity; one with **standard amounts** is like none.
- **Version:** an activity comes in Light, Moderate and Heavy versions. Standard quests use the Light version. When the versions add up, a log's amount or a changed card's target picks its version. The player never sees which.
- **Action:** one version of a KIND activity, such as golf's driving range. The player picks it by name.
- **Log:** one record of doing an activity, with an amount in the activity's unit and the time it was done.
- **Mastery:** a skill's progress, from Mastery 1 to 50. "Level" means the character level only.
- **XP owed:** character XP a correction took back that the current level needed. New XP repays it first.
- **Standard quest:** one activity with one target. It has no timer and stays until it's completed, dropped or swapped.
- **Elite quest:** a bigger quest with a 7-day timer, in its own kind of slot. It asks for a number of sessions, or one project.
- **Session:** one day whose logs reach an Elite quest's amount. **Project:** one amount that adds up across days.
- **Rarity:** Common, Uncommon, Rare or Epic. A picked quest can be offered an **upgrade** to a higher one, which asks for more and pays more.
- **Modified quest:** one whose card the player changed before picking it. It pays a flat 10 XP, or 50 for an Elite quest.
- **Sealed card:** a Heavy physical card that a player with an exercise limitation can't pick.
- **Offer:** the set of cards dealt for an empty slot. A **card** is one possible quest in an offer.
- **Quick picks:** the one-tap activity buttons at the top of the log screen.
- **Slot:**
  - A quest slot holds one active quest.
  - A skill slot holds one skill the player is building mastery in. A **swap** puts another skill in a filled one.
- **Game day:** the player's day, from midnight to midnight in their time zone.
- **Late-night window:** 12:00 to 3:00 AM, when a log can still count for the day that just ended. That day closes when the window ends.
- **Late log:** a log for one of the 3 days before today, made after that day closed. It can be changed for 2 hours.
- **Journey:** the short scene that plays a day back before the guild hall.
- **Ended day:** a game date the player ended with End the day. It can still be logged to while it's open, and later with Another day.
- **`LateLogout`:** the record that the question about yesterday was answered. Before Round 12 it also meant yesterday was finished.
- **Passed-over date:** a calendar date skipped by a time zone change. It's neither marked nor missed.
- **Intake:** the character creation questions about the player: birth year, training frequency, interests and the optional ones.
- **Active day:** a day with enough physical activity to count toward Forged Weekly!.
- **Load:** how much work a log was. A load of 1 is one default Light session.
- **Load pool:** the attributes that tire the same body or mind: Physical, Mental or Recovery. Its **fill** is how much of the day's optimal load is used.
- **Interest:** one of the catalog's specializations, such as Music, that the player picked.
- **Stale quest:** an active quest that hasn't moved for 3 game days. Its panel asks whether to keep or swap it.
- **Named streak:** a streak beside the main one: Well Rested! (nights) and Forged Weekly! (weeks).
- **Identity title:** a name for what the player does most, such as Musician, from Level 10.
- **Focus:** up to 3 active quests the player chose for the day, from Level 7.
- **Fading:** what an unused skill or attribute loses from Level 13. Its **best** is the most it ever had.
- **Recap:** what a character did up to Level 10, or from there to Level 20.
- **Round:** a group of Phase 2 milestones (R1, R2 and so on), one bigger item plus small wins.
