# Progress

Where the build stands. Claude Code updates this file at the end of every milestone (and whenever a session stops partway), so a new session can answer "what's my next step?".

## Current status

- **Next step:** Milestone M7, feedback and polish (`docs/IMPLEMENTATION_SPEC.md`).
- **Before starting M7:** make sure the M6 pull request (`m6-game-days`) is merged into `main` on GitHub, then switch to `main` and pull (`git checkout main`, `git pull`), and create a new `m7-polish` branch.
- **For M7:** every action already returns its events (XP_GAINED, LEVEL_UP, NEW_SKILL, SKILL_LEVEL_UP, QUEST_COMPLETED, ACHIEVEMENT_UNLOCKED, NEW_OFFER). Today the log screen shows them as plain text lines (`eventLines` in `LogScreen.tsx`), and the character sheet ignores the events from pick, reroll and the new-day choice. M7 turns them into moments.
- **Local setup reminders:** `.env` holds the Supabase and Google values (never committed; the database password is URL-encoded). The dev server is started from `.claude/launch.json` (`dev`). Git is signed in to GitHub through Git Credential Manager; the GitHub CLI isn't installed, so pull requests are opened on the website.
- **Last updated:** 2026-12-02

## Milestones

| Milestone | Status | Notes |
|---|---|---|
| M0: Project setup | Done | Next.js 16, Prisma 6 (pinned), Auth.js Google sign-in working against Supabase. First migration (`init`) ran here. |
| M1: Database and seed data | Done | `npx prisma db seed` loads 40 skills, 375 activities, 25 mentor lines, 1 achievement; safe to re-run. Added `Activity.specialization` (migration `activity_specialization`). |
| M2: Game rules library | Done | `src/server/game/`: levels, slots, gameDay, logging, quests, config. 93 tests pass. TC-QUEST-018 and 019 deferred (Elite quests, diminishing returns: out of the slice). |
| M3: Character creation | Done | `/create` flow (name, 1 to 5 starter skills with activity search, time zone, sleep schedule), `POST` and `GET /api/character`, `GET /api/skills`, `GET /api/activities`, `POST /api/skill-slots`, tabbed character sheet at `/`. The first offer is dealt by `services/offers.ts` (reuse it in M5). A cancelled sign-in returns to `/` with a message. 129 tests pass. |
| M4: Logging and corrections | Done | Log screen at `/log` (quick picks, "Help me find it" search, category lists, version and amount), today's logs with change amount and delete. `POST /api/logs`, `GET /api/logs/today`, `PATCH` and `DELETE /api/logs/[id]`. Each action locks the character, recalculates the whole game day and applies the difference (`game/rewards.ts`), with an `XpLog` entry for any XP change. A correction that would take back a level answers 409 `LEVEL_LOSS_WARNING` until confirmed. Added `ActivityLog.skillSlotted` (migration `log_skill_slotted`). 145 tests pass. |
| M5: Quests | Done | Quest log tab: accept or reroll each card, active quest with a progress bar, completed quests. `POST /api/offers/[id]/pick` and `/reroll` (body `{ position }`), `GET /api/quests`. Every log action now recalculates active quests (`services/questProgress.ts`) inside the same locked transaction: reaching the target completes the quest, pays its XP (plus Challenge Accepted +50 on the first completion, all added before the level check), locks the logs that counted and deals a new offer. Level-ups deal offers for newly unlocked quest slots. Shared transaction helpers moved to `services/tx.ts`. 153 tests pass. |
| M6: Game days and the new-day choice | Done | New-day choice: at the first visit of a new game day, the character sheet asks keep or swap for each quest picked before the day started (`game/newDay.ts`). `POST /api/quests/new-day` swaps (status SWAPPED, progress dropped) and deals new offers, once per game day. Settings: "Your day" on the Character tab, `PATCH /api/character/settings`, saved as a pending change for the next day change (one per day, 20-hour minimum day, rules from M2). A pending change becomes current on the next request after its first day ends (`settlePendingSettings`). Shared day fields moved to `DayFields.tsx`. 161 tests pass. |
| M7: Feedback and polish | Not started | |
| M8: Deploy (optional) | Not started | |

Status values: Not started, In progress, Done.

## Open questions

Design questions waiting for a decision, and decisions waiting to be written into the Drive docs. Take these to the design chat; once a doc is updated in Drive and reaches `docs/` with the weekly sync, remove the item here. Each item names the doc and section to change.

- Implementation spec: M1 says to run the first migration, but M0's Google sign-in needs the Auth.js tables, so it ran in M0. Update the spec in Drive to match.
- Decided 2026-12-01: the catalog puts the Endurance skill in two specializations (Cardio, and Outdoor Training for hike and ruck). Each activity now stores its own specialization, and a skill takes the one most of its activities use (ties: the first listed). Update ACTIVITY_CATALOG (Data Model Changes) and the Drive copy of schema.prisma.
- Decided 2026-12-02: the limit of 2 rewarded logs per activity per game day counts all versions of the activity together (its activity_group), so alternating Light, Moderate and Heavy can't give 6 rewarded logs. Update ACTIVITY_CATALOG (Proposed Reward Values).
- Decided 2026-12-02: when a time zone or sleep schedule change would make the first day under the new settings shorter than 20 hours, that day runs on to the following day change (it can last up to about 44 hours). Game dates never repeat or go backwards. Update DAYS_AND_TIME_ZONES (The Game Day).
- Implementation spec: M2 lists TC-QUEST-014 to 019, but 018 tests Elite sessions and 019 tests diminishing returns, both outside the slice. Deferred until those systems are built; the spec should say 014 to 017.
- Decided 2026-12-02: no activity of the Sleep skill is ever dealt as a quest (Morning light, Screens off before bed and so on, not only sleep and naps). Built as `STANDARD_QUESTS.neverQuestSkills` in `config.ts`. Update QUEST_SYSTEM and ACTIVITY_CATALOG (Sleep), and consider clearing `quest_types` on those rows in the sheet.
- Decided 2026-12-02: at character creation the player picks 1 to 5 starter skills from any categories, not one per category. Starter slots left unfilled stay empty, and the character sheet prompts the player to fill them whenever they're ready (any time, not only at a level-up). Built in M3. Update CHARACTER_CREATION (Screen 5: drop "one skill per life category" and the per-category pre-fill) and LEVEL_UNLOCKS (Skill slots, Level 1: "5 skill slots, one per category").
- Decided 2026-12-02: quest cards come from the player's slotted skills first. If those can't fill the offer, the rest come from other skills in the same categories as the slotted skills, then from the whole catalog. Rerolls follow the same order. Built in M3 (`standardQuestCandidates` in `quests.ts`). Update VERTICAL_SLICE_SCOPE (Quests: "dealt at random from Standard activities for the player's slotted skills"), ADAPTIVE_QUESTING_SYSTEM (Eligibility: "the activity's skill is in one of the player's skill slots") and LEVEL_UNLOCKS (Activities for skills that aren't in a slot: "The player gets no quests for that skill"). Also decide whether a card for a skill that isn't slotted should show the skill name, since LEVEL_UNLOCKS hides those names elsewhere.
- Decided 2026-12-02: the skill picker (at creation and when filling an empty slot) has two ways to choose: search by activity ("rock climbing" finds Climbing, matching activity names, aliases, skill names and specializations), or open a category dropdown and browse all its skills. Update CHARACTER_CREATION (Screen 5).
- Decided 2026-12-02: the character sheet is split into tabs: Character, Quest log, Skills, Achievements. Avatar, buffs and debuffs aren't shown until those systems are built (no placeholders). Note it wherever the character sheet layout is described.
- Implementation spec: M3 added `GET /api/skills` (the skill catalog by category), and brought forward `GET /api/activities` (from M4, for the activity search) and `POST /api/skill-slots` (from M5, for filling empty slots). Add `GET /api/skills` to the API Routes table and note which milestone the other two now belong to.
- Character creation (slice): avatars are out of the slice, so the avatar part of TC-CHAR-001 is skipped for now.
- Character names are limited to 30 characters (an input limit, not a game rule). Note it in CHARACTER_CREATION if that's the right number.
- Needs a decision (M4): how many quick picks the log screen shows. ACTIVITY_CATALOG says "most recent and most used" but gives no number. Built as 8 (`LOGGING.quickPickCount` in `config.ts`), ranked by how often the activity was logged, ties to the most recent, then filled with the catalog's default quick picks. Confirm or change in ACTIVITY_CATALOG (Logging Flows).
- Needs a decision (M4): LEVEL_UNLOCKS says a logged activity whose skill isn't in a slot "shows on screen only down to its specialization", with skill and activity names hidden. Not built: the log screen shows every activity's name, since the player picks it by name, and the M3 decision lets players browse the whole catalog. Decide whether the hiding rule stays, and update LEVEL_UNLOCKS (Activities for skills that aren't in a slot).
- Decided in M4 (confirm): the warning before a correction covers skill levels as well as the character level, including a skill dropping from Level 1 back to "not started" when its only log is deleted. ACTIVITY_CATALOG (Log corrections) only mentions undoing "a level-up".
- Decided in M4 (confirm): a skill's Level 1 comes from its earliest remaining log made while it was slotted, so deleting that log (with confirmation) takes the skill back to "not started" if no other log is left. Note it in SKILL_PROGRESSION or XP_TABLES (Skill Levels).

- Decided in M5 (confirm): a quest just completed can be dealt again in its slot's next offer; QUEST_SYSTEM doesn't rule it out. Decide whether the next offer should skip it.
- Decided in M5 (confirm): when a reroll has nothing new to deal (every candidate is already on show or in use), it's refused with "pick one of these cards" and the card keeps its reroll. QUEST_SYSTEM (Choosing a Quest) doesn't cover it.
- Decided in M5 (confirm): when a correction takes back the level that unlocked a quest slot, a slot holding a quest or offer stays ("slots are never taken away"), and completing that quest deals a new offer for it. QUEST_SYSTEM says slots are never taken away but not how this interacts with corrections.
- Implementation spec: M5 added completed quests to `GET /api/character` and `GET /api/quests` (the 20 most recent; a display limit, not a game rule), and the QUEST_COMPLETED event carries the activity name. Note it in the API Routes table.

- Decided in M6 (confirm): the new-day choice covers quests picked before the current game day started; a quest picked today waits until tomorrow. A quest left out of the answer is kept. Note it in QUEST_SYSTEM (Running a Quest).
- Decided in M6 (confirm): the new-day choice doesn't block anything. The character sheet shows it first, but logging or picking still works while it waits, and logs keep counting toward a quest until it's swapped. QUEST_SYSTEM says the choice comes "at the first login" but not whether it blocks.
- Decided in M6 (confirm): a pending time zone or sleep change can't be cancelled or replaced, and the next change is allowed once the first day under the new settings is over. DAYS_AND_TIME_ZONES only says one change per day. Also note that saving the same settings again is refused rather than using up the day's change.

## Session log

Newest first. One or two lines per session: what was done, and anything left half-finished.

- 2026-12-02: M6 done on branch `m6-game-days`. Checked against the running app with "Test Ranger" (test data changed directly in the database to fake a new day): the new-day panel showed the unfinished quest, swapping it dealt a new offer, a second choice the same day was refused, and a client-sent date was refused. Changed the time zone to Chicago: shown as waiting for Thursday 3:00 AM, a log made afterwards still used the old game date, and a second change was refused (TC-STREAK-010). With the change backdated, it became current on the next request and a new change could be scheduled. Test Ranger is now on Chicago time with a change back to New York waiting.

- 2026-12-02: M5 done on branch `m5-quests`. Checked against the running app with "Test Ranger": rerolled a card (the second reroll refused, extra fields and unknown offers refused), accepted Bouldering warm-up (20 minutes), logged 10 then 15 minutes: the quest completed with +18 XP and Challenge Accepted +50, reaching Level 2, both logs locked (a delete answers 409 LOCKED), a new offer dealt, and the XP audit log total (83) matching the character. Changing and deleting a log on an active quest moved its progress from 5 to 3 to 0 (the delete asked to confirm a Mobility level loss first). Not checked in the browser: a level-up unlocking a second quest slot (Level 3), covered by the slot rules tests only.

- 2026-12-02: M4 done on branch `m4-logging`. Checked against the running app with the "Test Ranger" character: New skill and skill level-up events, the third log of an activity giving no XP, the 15 XP daily cap, an amount change keeping XP and recording history, a delete letting a later log into the rewarded two, the level-loss warning and its confirmation, and refusals (amount over the maximum, a night's sleep, unknown activity, extra fields, someone else's log). The XP audit log total matches the character's XP. "Only today's logs" (TC-LOG-003) is covered by unit tests only, since it needs a second game day. Quest progress and locking come in M5 (TC-LOG-001's quest half, TC-LOG-002).

- 2026-12-02: M3 follow-up on the same branch: Sleep skill never a quest; starter skills 1 to 5 from any category with empty slots filled later (`POST /api/skill-slots`); quest cards fall back to the same categories, then the whole catalog; skill search by activity (`GET /api/activities`); character sheet tabs. Checked in the browser end to end: created a character with one skill (Climbing) found by activity search, got an offer of Climbing plus two Hobbies fallback cards, filled an open slot from the Skills tab, and checked the tabs at phone width. The old test character was deleted; the account now has a throwaway "Test Ranger" character.
- 2026-12-02: M3 done on branch `m3-character-creation` and checked in the browser with a real Google sign-in. Quest cards are read-only; pick and reroll come in M5. `GET /api/character` doesn't yet return the pending new-day choice or settle pending settings (M6). The creation form now shows the entered sleep length, after a test character was saved with a 12:00 PM bedtime meant as midnight.

- 2026-12-02: Session ended after M2 was pushed. Its pull request may still need merging; nothing is half-finished.
- 2026-12-02: M2 done on branch `m2-game-rules`. Pure game rules with 93 unit tests. For M4: the services must pass each log's `skillSlotted` as it was when the log was made, and query the daily log limit by activity_group.

- 2026-12-02: M1 done on branch `m1-seed-data` (built on top of `m0-project-setup`, whose pull request isn't merged yet). Seed script, CSV parsing with 23 unit tests, Activity.specialization migration.

- 2026-12-01: M0 done. App scaffolded, Supabase database connected, Google OAuth client set up, sign-in and sign-out verified. Branch `m0-project-setup` pushed; pull request into `main` to be opened on GitHub.

- 2026-12-01: Repo set up with CLAUDE.md, design docs, schema and catalog data. Ready to start M0.
