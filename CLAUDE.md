<!-- Main copy lives in the GitHub repo. The Drive copy is a backup: do not edit it there. -->
# Questing RL

Questing RL turns real-life self-improvement into an RPG. The player's character levels up from things they actually do: logging activities (a gym session, a study block) and completing quests built from those activities. Real life is the game world; the app is the quest log and character sheet.

## Current goal: the vertical slice

We are building the **vertical slice**: the smallest version that works end to end. Read `docs/VERTICAL_SLICE_SCOPE.md` before starting any task. The build order, milestone by milestone, is in `docs/IMPLEMENTATION_SPEC.md`.

**In the slice:** Google sign-in, short character creation, activity logging with corrections, character XP and levels, skill XP and skill levels with skill slots, Standard quests (3-card offers, one reroll per card), quest progress, the new-day keep-or-swap choice, the Challenge Accepted achievement, and game days based on the player's time zone.

**Not in the slice. Do not build these, even though other docs describe them:** Elite quests, quest upgrades and rarity, the 4th card and second reroll, adaptive questing and interest scores, attributes, load pools, diminishing returns, buffs and debuffs, streaks, the sleep system, the logout ritual, notifications, avatars, currency, other achievements, and the other level unlocks.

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

**Live app:** deployed on Vercel from `main`, with its own Supabase database (separate from the local one). The live connection string lives in `.env.live` (never committed), which only the two `db:live` scripts read. After merging a migration into `main`, run `npm run db:live:migrate`; after a catalog CSV update, run `npm run db:live:seed`. The app's own settings (database URL, Auth.js and Google values) are set in the Vercel project, not in files.

## Project structure

```
src/app/                  pages, plus API route handlers in src/app/api/
src/server/game/          game rules: pure functions, no database or framework imports
src/server/game/config.ts every tunable number (XP ranges, curves, limits, slot formulas)
src/server/services/      loads data, calls game rules, saves results in one transaction
src/server/catalog/       parses and validates the catalog CSVs for the seed (pure, tested)
src/server/auth.ts        Auth.js setup
src/lib/                  types and helpers that are safe to use in the browser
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
4. **Never trust the client.** The client only sends choices and amounts ("reroll card 1", "log 30 MINUTES of FIT_WALK_L"). The server decides dates, XP, rewards and card contents, and ignores any date, XP, rarity or reward the client sends.
5. **Rewards are granted once.** Every action that grants a reward runs in one Prisma transaction, backed by unique constraints and an `XpLog` entry, so it can't pay twice.
6. **Ownership:** every query is scoped to the signed-in user. A record that belongs to someone else returns "not found".
7. **Time:** store every timestamp in UTC. Work out the game date from the player's named time zone (for example `America/New_York`) and sleep schedule. Never use the server's local time.
8. **No magic numbers in game rules.** Tunable values live in `config.ts`.

## Game rules for the slice

This is a summary. If it disagrees with `docs/`, the docs win. Flag the mismatch.

### Game day (`docs/DAYS_AND_TIME_ZONES.md`)
- The day changes halfway through the player's sleep schedule: bed at 23:00 and up at 07:00 means it changes at 03:00. With no schedule, it changes at 04:00.
- The game date is the calendar date the game day started on.
- A change to the time zone or sleep schedule takes effect at the next day change. Allow at most one change per day, and a game day always lasts at least 20 hours.
- Day-change effects (daily limits, the new-day choice) are worked out on the next request. No scheduled jobs are needed in the slice.

### Character (`docs/XP_TABLES.md`, `docs/LEVEL_UNLOCKS.md`)
- Levels 1 to 30. Store total XP and work out the level from it.
- Level 2 needs 50 XP. For Level 3 and up, XP for that level = 100 + 17.81 × (L − 2)^1.5, rounded to the nearest 5.
- Standard quest slots = 1 + floor(level ÷ 3). Skill slots = min(12, 5 + floor(level ÷ 4)).
- "Challenge Accepted" achievement: +50 XP on the first quest completion. Add all XP from the event before checking for a level-up.

### Skills (`docs/SKILL_PROGRESSION.md`, `docs/XP_TABLES.md`)
- Character creation picks five starter skills, one per category: FITNESS, HEALTH, CAREER, EDUCATION, HOBBIES. Each new skill slot is filled by the player's choice.
- A skill in a slot reaches Level 1 with its first log, and that log's skill XP counts toward Level 2.
- For Level 2 and up, skill XP for that level = 15 × 1.1^(L − 2), rounded half up. The cap is Level 50.
- Logs for skills that aren't in a slot are saved but give no skill XP.

### Logging (`docs/ACTIVITY_CATALOG.md`)
- The player picks an activity and an amount. Reject amounts above the activity's `max_amount_per_log`.
- Each log gives the catalog row's `character_xp` and `skill_xp`.
- Only the first 2 logs of each activity per game day give XP. Later logs still count toward quests.
- Character XP from logs is capped at 15 per game day.
- A night's sleep (`HLT_SLEEP_*`) is not logged through the activity log.
- **Corrections:**
  - The player can change the amount of, or delete, logs from the current game day only.
  - Recalculate XP, the daily limits and quest progress afterwards. A correction can lower a level, so warn the player before saving.
  - Logs that counted toward a completed quest are locked.
  - Keep a history of every change.

### Standard quests (`docs/QUEST_SYSTEM.md`)
- **Offers:**
  - An empty slot gets an offer of 3 cards, saved on the server.
  - Each card is one activity at its Light version: a catalog row whose `quest_types` includes `STANDARD`. The target is the row's `default_amount`.
  - Each card shows flavor text and a character XP reward, rolled at random from 10 to 25 when the card is dealt.
  - Cards come only from the player's slotted skills. A card is never dealt for an activity that's already in an active quest or in another open offer, and an offer never repeats an activity.
- **Rerolls:** each card can be rerolled once. The new card can't repeat the activity it replaced or any card on show, and its XP is rolled again.
- **Picking:** the picked card fills the slot. The other cards are discarded.
- **Which logs count:** only logs made after the pick.
  - Same activity:
    - If `versions_differ_by` is AMOUNT, any version counts and adds its full amount.
    - If it's KIND, only the same version or a heavier one counts.
  - Other activities count only if all of these hold: same skill, same time unit (MINUTES or HOURS), and an `intensity_score` at least as high as the objective's.
  - COUNT, REPS, PAGES and LITERS objectives only accept the same activity.
  - Amounts beyond the target are dropped. One log can count toward several quests.
- **Completion:** as soon as the target is reached, grant the quest XP, write the `XpLog` entry and deal a new offer for that slot, all in one transaction. There's no daily limit on quests.
- **New-day choice:** at the first request of a new game day, the player chooses keep or swap for each unfinished quest. Swapping drops its progress and deals a new offer. Quests can only be swapped here, once per slot per game day.
- **Flavor text:**
  - Each card gets one line, picked at random from `prisma/data/mentor_lines.csv` for the card's category.
  - Lines are plain text with no fill-ins, because the card shows the objective separately. The current lines are placeholders.

## Catalog data

- **Source:** the `[DATA_SCHEMAS]ACTIVITY_CATALOG` Google Sheet, Activities tab, exported to `prisma/data/activities.csv` and loaded by the seed.
- **Columns used in the slice:** `code`, `activity_group`, `name`, `intensity`, `category`, `specialization`, `primary_skill`, `unit`, `default_amount`, `max_amount_per_log`, `character_xp`, `skill_xp`, `intensity_score`, `quest_types`, `versions_differ_by`, `active`.
- **`quest_types`:** a comma-separated list such as `STANDARD, ELITE`. Trim the spaces.
- **Versions:** an activity's three versions share an `activity_group` and differ by `intensity` (LIGHT, MODERATE, HEAVY).
- **Mentor lines:** the MentorLines tab of the same sheet is exported to `prisma/data/mentor_lines.csv`. Columns: `line_id`, `category`, `speaker`, `line`, `status`.

## Design docs

- `docs/` holds Markdown exports of the Google Drive design docs. `docs/README.md` lists each doc with its version and export date.
- Don't edit files in `docs/` here. Changes are made in Drive and exported again.
- If the code and a doc disagree, or a doc's version looks older than a rule you were told about, stop and ask.

## How to work here

- **Start every session by pulling.** Before anything else, run `git pull` so you have the latest docs and catalog data from GitHub (the weekly sync updates them). If the pull reports a conflict, stop and ask.
- **Keep `PROGRESS.md` current.** Read it at the start of every session. When a milestone is done, or a session stops partway, update the milestone table, the next step, any open design questions and the session log, then commit it with the rest of the work.
- **Docs are the source of truth.** If something you need isn't in `docs/`, or two docs disagree, stop and ask. Don't invent game rules. Once a decision is made, note it so the doc can be updated.
- **Stay inside the slice.** If a task seems to need something on the "not in the slice" list, ask first.
- **Work in small steps.** Before calling a step done, run `npm run lint`, `npm test` and `npm run build`.
- **Tests:**
  - Every game rule gets unit tests.
  - Name tests after the test plan ID when one exists, for example `TC-QUEST-014: logs add up across activities`.
  - Use `docs/EXPLOIT_AND_ABUSE_CHECKLIST.md` for server-side checks.
- **Schema changes:** edit `prisma/schema.prisma`, then run `npx prisma migrate dev --name <change>`. Never edit a migration that has already been applied.
- **Secrets:** keep them in `.env`, which is never committed. Keep `.env.example` up to date.
- **Player-facing text:**
  - Use the RPG voice: quest log, character sheet, adventurer. Never say "tasks" or "productivity".
  - Be encouraging and never shame the player. Misses are always handled gently.

## Glossary

- **Activity:** a catalog entry the player can log, such as `FIT_WALK_L`, the Short walk.
- **Version:** an activity comes in Light, Moderate and Heavy versions. Standard quests use the Light version.
- **Log:** one record of doing an activity, with an amount in the activity's unit.
- **Standard quest:** one activity with one target. It has no timer and stays until it's completed or swapped.
- **Offer:** the set of cards dealt for an empty slot. A **card** is one possible quest in an offer.
- **Slot:**
  - A quest slot holds one active quest.
  - A skill slot holds one skill the player is leveling.
- **Game day:** the player's day. It changes halfway through their sleep schedule, not at midnight.
- **New-day choice:** keep or swap each unfinished quest, once per game day.
