# Progress

Where the build stands. Claude Code updates this file at the end of every milestone (and whenever a session stops partway), so a new session can answer "what's my next step?".

## Current status

- **Next step:** Milestone M4, logging and corrections (`docs/IMPLEMENTATION_SPEC.md`).
- **Before starting M4:** make sure the M3 pull request (`m3-character-creation`) is merged into `main` on GitHub, then switch to `main` and pull (`git checkout main`, `git pull`), and create a new `m4-logging` branch.
- **Local setup reminders:** `.env` holds the Supabase and Google values (never committed; the database password is URL-encoded). The dev server is started from `.claude/launch.json` (`dev`). Git is signed in to GitHub through Git Credential Manager; the GitHub CLI isn't installed, so pull requests are opened on the website.
- **Last updated:** 2026-12-02

## Milestones

| Milestone | Status | Notes |
|---|---|---|
| M0: Project setup | Done | Next.js 16, Prisma 6 (pinned), Auth.js Google sign-in working against Supabase. First migration (`init`) ran here. |
| M1: Database and seed data | Done | `npx prisma db seed` loads 40 skills, 375 activities, 25 mentor lines, 1 achievement; safe to re-run. Added `Activity.specialization` (migration `activity_specialization`). |
| M2: Game rules library | Done | `src/server/game/`: levels, slots, gameDay, logging, quests, config. 93 tests pass. TC-QUEST-018 and 019 deferred (Elite quests, diminishing returns: out of the slice). |
| M3: Character creation | Done | `/create` flow (name, starter skills, time zone, sleep schedule), `POST` and `GET /api/character`, `GET /api/skills`, character sheet at `/`. The first offer is dealt by `services/offers.ts` (reuse it in M5). A cancelled sign-in returns to `/` with a message. 110 tests pass. |
| M4: Logging and corrections | Not started | |
| M5: Quests | Not started | |
| M6: Game days and the new-day choice | Not started | |
| M7: Feedback and polish | Not started | |
| M8: Deploy (optional) | Not started | |

Status values: Not started, In progress, Done.

## Open questions

Design questions waiting for a decision. Take these to the design chat; once decided, the answer goes into the Drive docs and reaches `docs/` with the weekly sync.

- Implementation spec: M1 says to run the first migration, but M0's Google sign-in needs the Auth.js tables, so it ran in M0. Update the spec in Drive to match.
- Decided 2026-12-01: the catalog puts the Endurance skill in two specializations (Cardio, and Outdoor Training for hike and ruck). Each activity now stores its own specialization, and a skill takes the one most of its activities use (ties: the first listed). Update ACTIVITY_CATALOG (Data Model Changes) and the Drive copy of schema.prisma.
- Decided 2026-12-02: the limit of 2 rewarded logs per activity per game day counts all versions of the activity together (its activity_group), so alternating Light, Moderate and Heavy can't give 6 rewarded logs. Update ACTIVITY_CATALOG (Proposed Reward Values).
- Decided 2026-12-02: when a time zone or sleep schedule change would make the first day under the new settings shorter than 20 hours, that day runs on to the following day change (it can last up to about 44 hours). Game dates never repeat or go backwards. Update DAYS_AND_TIME_ZONES (The Game Day).
- Implementation spec: M2 lists TC-QUEST-014 to 019, but 018 tests Elite sessions and 019 tests diminishing returns, both outside the slice. Deferred until those systems are built; the spec should say 014 to 017.

- Decided 2026-12-02: no activity of the Sleep skill is ever dealt as a quest (Morning light, Screens off before bed and so on, not only sleep and naps). Built as `STANDARD_QUESTS.neverQuestSkills` in `config.ts`. Update QUEST_SYSTEM and ACTIVITY_CATALOG (Sleep), and consider clearing `quest_types` on those rows in the sheet.
- Decided 2026-12-02, not built yet: at character creation the player picks 1 to 5 starter skills from any categories, not one per category. Unfilled starter slots stay empty, with a prompt to fill them when ready. Update CHARACTER_CREATION (Screen 5) and LEVEL_UNLOCKS (Skill slots: "5 skill slots, one per category").
- Character creation (slice): the doc says categories without an interest pick get "the most common starter skill". Interests aren't in the slice and the doc doesn't say which skill is most common, so the form starts with nothing chosen and the player picks one skill per category. Decide the defaults (or drop the pre-fill) in CHARACTER_CREATION.
- Character creation (slice): avatars are out of the slice, so the avatar part of TC-CHAR-001 is skipped for now.
- Implementation spec: M3 added `GET /api/skills` (the skill catalog by category, for starter skills and later for new skill slots). Add it to the API Routes table.
- Character names are limited to 30 characters (an input limit, not a game rule). Note it in CHARACTER_CREATION if that's the right number.

## Session log

Newest first. One or two lines per session: what was done, and anything left half-finished.

- 2026-12-02: M3 done on branch `m3-character-creation` and checked in the browser with a real Google sign-in. Quest cards are read-only; pick and reroll come in M5. `GET /api/character` doesn't yet return the pending new-day choice or settle pending settings (M6). The creation form now shows the entered sleep length, after a test character was saved with a 12:00 PM bedtime meant as midnight.

- 2026-12-02: Session ended after M2 was pushed. Its pull request may still need merging; nothing is half-finished.
- 2026-12-02: M2 done on branch `m2-game-rules`. Pure game rules with 93 unit tests. For M4: the services must pass each log's `skillSlotted` as it was when the log was made, and query the daily log limit by activity_group.

- 2026-12-02: M1 done on branch `m1-seed-data` (built on top of `m0-project-setup`, whose pull request isn't merged yet). Seed script, CSV parsing with 23 unit tests, Activity.specialization migration.

- 2026-12-01: M0 done. App scaffolded, Supabase database connected, Google OAuth client set up, sign-in and sign-out verified. Branch `m0-project-setup` pushed; pull request into `main` to be opened on GitHub.

- 2026-12-01: Repo set up with CLAUDE.md, design docs, schema and catalog data. Ready to start M0.
