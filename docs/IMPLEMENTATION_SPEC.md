<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1j-mBrE0fPP-WEIX304PCz6DW-F2pNJFL-PFsQwKFxf4/edit | Exported 2027-01-02 -->

# **Implementation Spec: Vertical Slice**

Version: 0.57  
Status: Draft  
Last Updated: 01/02/2027  
Owner: Travis  
Related: \[PRODUCT\]VERTICAL\_SLICE\_SCOPE, \[PROGRESSION\]QUEST\_SYSTEM, \[PRODUCT\]ACTIVITY\_CATALOG, \[PROGRESSION\]XP\_TABLES, \[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES, \[QA\]MVP\_TEST\_PLAN, CLAUDE.md and prisma/schema.prisma in the repo

## **Purpose**

This is the build order for the vertical slice. Each milestone is small enough for one or two Claude Code sessions, ends with something you can check, and builds on the one before. Scope is in \[PRODUCT\]VERTICAL\_SLICE\_SCOPE; this document only says in what order to build it and how to know each step is done.  
For the slice, this document replaces the phases in the Roadmap.

## **How to Run Each Milestone**

> * Start a Claude Code session with: "Read CLAUDE.md and docs/IMPLEMENTATION\_SPEC.md. Build Milestone N." Claude Code should plan first, then build.  
> * A milestone is done when its checks pass and npm run lint, npm test and npm run build all pass.  
> * Commit at the end of each milestone with a message like "M3: character creation".  
> * If Claude Code hits a question the docs don't answer, it stops and asks. Record the answer in the right Drive doc.

## **Milestones**

### **M0: Project setup**

> * Next.js (App Router) with TypeScript in strict mode, Tailwind, ESLint, Vitest, Prisma, Zod, date-fns with @date-fns/tz, and Auth.js with the Google provider and Prisma adapter.  
> * Folder structure as in CLAUDE.md. A .env.example listing DATABASE\_URL, AUTH\_SECRET, AUTH\_GOOGLE\_ID and AUTH\_GOOGLE\_SECRET.  
> * A local PostgreSQL database (for example Docker, or a free hosted database such as Neon or Supabase).  
> * You'll need to create a Google OAuth client in Google Cloud Console. Claude Code can walk you through it.  
> * Run the first database migration from prisma/schema.prisma (moved here from M1 on 12/01/2026, because Google sign-in stores its accounts and sessions in the database).  
> * **Done when:** npx prisma validate passes, the first migration is applied, the app runs, and you can sign in and out with Google.

### **M1: Database and seed data**

> * The database tables already exist from the first migration in M0.  
> * prisma/seed.ts loads: skills (one per distinct primary\_skill, with its category and specialization), the 375 activities from prisma/data/activities.csv, the mentor lines from prisma/data/mentor\_lines.csv, and the Challenge Accepted achievement (50 XP).  
> * Seeding can be run again safely (it updates rows by code instead of duplicating them).  
> * **Done when:** npx prisma db seed runs cleanly, and the database has 375 activities, 25 mentor lines and 1 achievement. Since 12/15/2026 the catalog has 405 activities (6 of them retired: Sleep and Water on waking) and 41 skills (B-061), new names with the old ones as aliases (B-056), a hand-set versions\_differ\_by (B-063) and a safety\_note column (B-062), and water is counted in cups (B-057: a CUPS unit replaces LITERS, and past water logs convert at 4.2 cups per liter); the quest round seeds them. Since 12/24/2026 it has 408 activities, with Physical therapy and a random\_pool column. Since the food trim (12/25/2026, B-082), 384 of them are active.

### **M2: Game rules library**

Pure functions in src/server/game with unit tests, no database. Building these first means every later milestone just wires them up.

> * config.ts: every tunable number.  
> * Character levels: level from total XP, XP to next level (TC-XP tests).  
> * Skill levels: Level 1 on first log, then the 15 × 1.1 curve (TC-SKILL-007, TC-SKILL-008).  
> * Slots: Standard quest slots and skill slots from level.  
> * Game day: game date for an instant, given time zone and sleep schedule, including the 4:00 AM default, pending changes and the 20-hour minimum (TC-STREAK-007, TC-STREAK-010).  
> * Log rewards: 2 rewarded logs per activity per game day, 15 XP daily cap, no skill XP outside slots.  
> * Card dealing: eligible activities, no repeats, XP roll, mentor line, rerolls.  
> * Quest progress: which logs count and how much (TC-QUEST-014 to TC-QUEST-017; 018 and 019 test Elite quests and diminishing returns, which come after the slice).  
> * **Done when:** every function has tests, including the test plan cases named above, and they pass.

### **M3: Character creation**

> * After first sign-in, a short flow: character name, one starter skill per category (5 total, from the seeded skills), time zone (detected from the browser and confirmed) and sleep schedule (bedtime and wake time).  
> * Saving creates the character, the five skill slots and the first quest offer.  
> * A basic character sheet: name, level, XP bar, skills with levels, and the quest area.  
> * **Done when:** TC-ACCOUNT-001 to 005 and TC-CHAR tests pass, and a new player lands on their character sheet with a 3-card offer.

### **M4: Logging and corrections**

> * Log screen: search activities by name or alias, grouped by category, quick picks first; enter an amount in the activity's unit.  
> * Today's logs list, with edit and delete for logs that aren't locked.  
> * Each log applies rewards, skill XP and level-ups on the server and returns what happened.  
> * **Done when:** TC-LOG-001 to 003 and the skill tests pass, and logging shows XP and level-up feedback.

### **M5: Quests**

> * Quest area shows each slot: an open offer (3 cards with reroll buttons) or an active quest with a progress bar. Since the 12/14/2026 polish pass, the quest log shows one slot's offer at a time.  
> * Reroll and pick, saved on the server.  
> * Every log updates progress on matching active quests. When a quest's target is reached, the same transaction grants the quest XP, grants Challenge Accepted on the first completion, locks the logs that counted, and deals a new offer.  
> * New quest slots appear at Levels 3, 6 and 9; new skill slots at Levels 4 and 8, where the player picks a skill.  
> * **Done when:** TC-QUEST tests for offers, rerolls, picking, progress and completion pass, and the first completed quest reaches Level 2\.

### **M6: Game days and the new-day choice**

> * On the first request of a new game day, the app shows keep or swap for each unfinished quest. Swap drops progress and deals a new offer. Retired 12/14/2026: stale quests (B-060, \[PROGRESSION\]QUEST\_SYSTEM v0.7) replace this daily choice in the quest round (Q6).  
> * Settings: change time zone and sleep schedule, applied at the next day change, once per day.  
> * **Done when:** TC-QUEST-008, TC-STREAK-007 and TC-STREAK-010 pass.

### **M7: Feedback and polish**

> * Moments for quest complete, level up, new skill and achievement unlocked, driven by the events each API call returns.  
> * RPG styling, readable on a phone-sized screen.  
> * **Done when:** you can play through every item in "Done When" in \[PRODUCT\]VERTICAL\_SLICE\_SCOPE.

### **M8: Deploy (optional for the slice)**

> * Deploy to Vercel with a hosted PostgreSQL database, so you can use it on your phone day to day.

## **Round 1: Decisions Made After the Slice**

Round 1 builds the decisions made on 12/02 and 12/03/2026, after the slice went live (backlog B-001, \[ROADMAP\]MVP\_PHASE\_2). Some of them may already be in place, from the slice or from earlier Round 1 work. For each milestone, check its Done when first and build only what's missing.  
Run each milestone the same way as M0 to M8, on its own branch, starting the session with: "Read CLAUDE.md and docs/IMPLEMENTATION\_SPEC.md. Build Milestone R1.1." R1.1 changes the database, so after it's merged, apply it to the live database with npm run db:live:migrate.

### **R1.1: Character level never goes down**

> * Follows \[PROGRESSION\]CHARACTER\_AND\_MASTERY (decided 12/03/2026). The character level is the highest level reached. It never goes down, so slots and other unlocks are never taken away.  
> * XP owed: when a log correction takes back character XP that the current level needed, the level stays and the difference becomes XP owed. New character XP repays what's owed before it counts toward the next level.  
> * The character XP bar shows the XP owed whenever there is any.  
> * Corrections no longer warn about losing a character level. The warning before saving covers mastery only: a correction that lowers a skill's mastery, or takes a skill back to not started, still warns.  
> * Database: store the highest level reached and the XP owed, or what's needed to work them out. Existing characters keep their current level with nothing owed.  
> * **Done when:** a correction that would have dropped a level keeps the level and shows the XP owed, the next logs repay it before the bar moves toward the next level, the level-loss warning is gone while the mastery warning still shows, a slot unlocked at a level stays after a correction, and the live database is migrated.

### **R1.2: Mastery naming**

> * Skills have mastery, not levels (\[PROGRESSION\]CHARACTER\_AND\_MASTERY, Naming, decided 12/03/2026). "Level" in the app always means the character level.  
> * Rename skill levels to mastery in every screen, moment and message: "Climbing, Mastery 7", "Mastery up" instead of "Skill level up", and mastery XP instead of skill XP. The tier names (Beginner to Master) stay.  
> * Code and database names can stay as they are. This milestone changes only what the player reads.  
> * **Done when:** no text shown to the player calls a skill's progress a level, and the Skills tab, skill moments and log results all say mastery.

### **R1.3: Quick picks and quest cards**

> * Quick picks: 8 one-tap buttons on the log screen. First, activities that count toward one of the player's open quests; then the most logged; then the most recent. Remaining spots are filled from the catalog's default set (\[PRODUCT\]ACTIVITY\_CATALOG, decided 12/03/2026).  
> * After a quest is completed, its activity is skipped in that slot's next offer (\[PROGRESSION\]QUEST\_SYSTEM, decided 12/03/2026).  
> * A quest card for a skill that isn't in one of the player's skill slots shows the skill's name. Activities for unslotted skills show their real activity and skill names everywhere (\[PROGRESSION\]LEVEL\_UNLOCKS, decided 12/03/2026).  
> * A reroll with nothing new to deal is refused with a prompt to pick one of the cards, and the card keeps its reroll (\[PROGRESSION\]QUEST\_SYSTEM, decided 12/02/2026).  
> * **Done when:** with an open walk quest, its walk is the first quick pick; a completed quest's activity never comes back in that slot's next offer; a card for an unslotted skill shows the skill's name; and a refused reroll leaves the card's reroll unused.

### **R1.4: Waiting settings changes**

> * Follows \[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES (decided 12/03/2026). A change to the time zone or sleep schedule waits until the next day change. While it waits, the player can cancel it or replace it at no cost.  
> * Only changes that take effect count toward the once-per-day limit.  
> * Saving the same values again shows "Nothing changed" instead of an error.  
> * The settings screen shows a waiting change, when it takes effect, and a way to cancel it.  
> * **Done when:** a waiting change can be cancelled (the current settings stay) or replaced (the new values wait instead), a replaced change counts once toward the daily limit, saving the same values shows "Nothing changed", and TC-STREAK-010 still passes.

### **R1.5: CLAUDE.md and PROGRESS.md**

> * Update CLAUDE.md: the project is past the vertical slice and building Phase 2 in rounds (docs/ROADMAP\_PHASE\_2.md). Its rules summary matches the docs after Round 1: level never goes down (XP owed), mastery naming, 1 to 5 starter skills, quick picks and the card rules above.  
> * Update PROGRESS.md: clear the open questions the docs now answer, and add the Round 1 and Round 2 milestones to the milestone table.  
> * **Done when:** CLAUDE.md describes the project as it is now, and every open question left in PROGRESS.md is still open in the docs.

## **Round 2: Main Streak and Small Wins**

Phase 2 rounds are added here as they're decided (\[ROADMAP\]MVP\_PHASE\_2). Round 2 covers backlog items B-004 to B-007 and B-037: the shared theme, the Turn in button, the main streak with Ilyra's Grace, and the final mentor lines with the Hobbies mentor (decided 12/04/2026).  
Start Round 2 once Round 1 is merged and live. Run each milestone the same way as M0 to M8, on its own branch, starting the session with: "Read CLAUDE.md and docs/IMPLEMENTATION\_SPEC.md. Build Milestone R2.1." Database changes are tested locally first, then applied to the live database after merging (npm run db:live:migrate, and npm run db:live:seed after a catalog change).

### **R2.1: Shared theme**

> * Every color, font, size and spacing value lives in one theme: CSS variables in globals.css, mapped to Tailwind theme tokens. Components use the tokens, never a raw color or font name.  
> * Shared components for the pieces every screen repeats: buttons, cards, panels, tabs, progress bars and moments. Each screen uses them instead of its own copy.  
> * The look doesn't change. Parchment by day, the tavern by night, the gold accent and Cinzel headings all stay. This comes first so the later milestones build on the shared components.  
> * **Done when:** a search of src finds no hex colors or font names outside the theme, every screen looks the same as before in light and dark at phone width, and changing the accent in the theme changes it on every screen.

### **R2.2: Turn in button**

> * Each active quest gets a Turn in button. It opens the log screen with the quest's activity chosen and the amount still needed filled in, read from the link (for example /log?activity=FIT\_WALK\_L\&amount=10).  
> * The player can change the amount before saving. The log is saved and checked the same way as any other, and completion still happens through it.  
> * The link only fills in the form. An unknown activity or a bad amount is ignored, and the log screen opens as usual.  
> * **Done when:** turning in the remaining amount completes the quest with its usual moments, turning in less moves the progress bar, and a hand-edited link with a bad activity or amount opens a normal log screen.

### **R2.3: Streak rules library**

> * Pure functions in src/server/game/streaks.ts with unit tests and no database, following \[PROGRESSION\]STREAK\_SYSTEM.  
> * Grace requirement for the number held: 3, 6, 12, 21, 33, 48, then 3 more per step (66, 87, 111 and so on). The numbers go in config.ts.  
> * Judging: given the game dates that have at least one log and the range of days to judge, walk the days in order and return each day's result (MARKED, GRACE or MISSED), plus the count, personal best, Grace held and progress toward the next Grace. The same function rebuilds a streak from the start of its history, which Missed Day Entry will need in R4.  
> * **Done when:** TC-STREAK-001, 002, 003, 005, 008 and 009 pass as unit tests, along with the worked example in STREAK\_SYSTEM (days 1 to 18), the mark 3, miss 1 routine from its note, and the requirements after 48\.

### **R2.4: Main streak in the app**

> * Tables: Streak (the catalog, seeded with the main streak), CharacterStreak (count, personal best, Grace held, progress toward the next Grace, last day judged) and StreakPeriod (one row per judged day, with its result). STREAK\_SYSTEM keys these by user; the app keys game data by character, so they belong to the character.  
> * Judging happens on the server at the first request of a new game day, in the same place as the new-day choice and pending settings: every day from the last one judged up to yesterday, in one locked transaction. Today is never judged, so a log made or deleted today only decides whether today will count.  
> * History: a character with no streak record yet is judged from the game date of its first log, so characters already on the live app start with their real count. No separate script is needed.  
> * Events: the request that judges days returns STREAK\_GRACE\_EARNED, STREAK\_GRACE\_USED and STREAK\_BROKEN (with the count it ended at), shown as moments with the streak's messages. When several days are judged at once, one moment sums them up, and the first judging of a character's history shows none. The first log of a game day returns STREAK\_DAY\_MARKED, shown as a short note ("Today counts toward your streak"), not a full moment.  
> * Character tab: the streak count with a small Grace icon and the number held, and whether today is marked yet. The count goes up when a day is judged, not when it's logged. Opening it shows the count, personal best, Grace held, progress toward the next Grace ("7 of 12") and one line about Ilyra's Grace. GET /api/character returns it.  
> * Main streak messages, until final text is written: active "You've shown up {count} days running." Broken "Your streak ended at {count} days. Today is a fresh start."  
> * Not in this round: the streak-at-risk warning (TC-STREAK-004, with notifications in the mobile app), named streaks, and the streak achievements (R3).  
> * **Done when:** TC-STREAK-001, 002, 003, 005 and 006 pass against the running app (dates faked in the database as in M6), a second request on the same day judges nothing, and after deploy the live character's streak matches its logged days since 12/02.

### **R2.5: Final mentor lines and the Hobbies mentor**

> * Ready (decided 12/04/2026): the Hobbies mentor is Bard Wren (\[PROGRESSION\]LIFE\_CATEGORIES), and the MentorLines tab holds 10 FINAL lines for each of the five mentors. Ten retired lines stay on the tab as PLACEHOLDER.  
> * Export the tab to prisma/data/mentor\_lines.csv and seed it. New cards are dealt only from FINAL lines. Old placeholder lines stay in the database, because cards already dealt point at them.  
> * Hobbies cards show the new mentor's name instead of Narrator.  
> * **Done when:** new cards use only FINAL lines, a new Hobbies card shows the new mentor, older cards still show their lines, and the live database is seeded.

## **Round 3: More Achievements**

Round 3 covers backlog item B-008: the 33 achievements in \[PROGRESSION\]ACHIEVEMENT\_SYSTEM, with unlocking and an Achievements tab (decided 12/04/2026). Claude Code proposed this split and it was approved on 12/07/2026; it was written here after the round was built.  
Run each milestone the same way as Round 2, on its own branch, starting the session with: "Read CLAUDE.md and docs/IMPLEMENTATION\_SPEC.md. Build Milestone R3.1." R3.1 and R3.3 change the database, so the live database is migrated for both (npm run db:live:migrate) and seeded after R3.1 (npm run db:live:seed).

### **R3.1: Achievement catalog**

> * All 33 achievements live in config.ts (ACHIEVEMENTS), in the order of ACHIEVEMENT\_SYSTEM, each with a fixed code. Codes are database keys and never change once they're live.  
> * Each achievement has a kind (CHARACTER\_LEVEL, STREAK, STREAK\_COMEBACK, QUESTS\_COMPLETED, CATEGORY\_FIRST\_QUEST or CATEGORY\_MASTERY), a target, a category for the two category kinds, a hidden flag (Comeback Story only) and a sort order. XP comes from \[PROGRESSION\]XP\_TABLES; level achievements give none.  
> * The seed checks the catalog and upserts every row by code. Challenge Accepted is looked up from the catalog like the rest.  
> * **Done when:** the seed runs twice with 33 achievements both times, a broken catalog entry stops the seed, and an existing Challenge Accepted unlock still shows.

### **R3.2: Achievement rules library**

> * Pure functions in src/server/game/achievements.ts with unit tests and no database: each achievement's progress in its own terms, what a set of facts newly earns, the XP an unlock pays, and the order of the Achievements tab.  
> * Streak achievements are earned by the personal best, and their bars follow the current streak. Comeback Story needs a streak of at least 1 day to have ended first, and Grace days pause a streak. Mastery achievements use the best skill in the category, slotted or not (decided 12/07/2026, \[PROGRESSION\]ACHIEVEMENT\_SYSTEM).  
> * **Done when:** unit tests cover every kind, including a personal best above the current streak, a missed day with no streak running, and a skill that has left its slot.

### **R3.3: Unlocking in the app**

> * Achievements are checked after every log action and at the day change, once streak days are judged, in the same locked transaction. Achievements that pay XP come first, and their XP joins the event's other XP before the one level-up check. Level achievements are then checked for the level reached.  
> * Each unlock is saved once per character and never taken back, with an XpLog entry (none for 0 XP), and returns ACHIEVEMENT\_UNLOCKED with its moment. Challenge Accepted unlocks the same way as the rest.  
> * Backfill: a character that existed before Round 3 gets every achievement it already qualifies for at its next sheet load, shown as one moment ("Your deeds are remembered"). New column Character.achievementsBackfilledAt: empty for existing characters, set for new ones.  
> * **Done when:** the backfill runs once and a second load gives nothing, a log that earns an achievement shows its moment and XP, deleting that log keeps the achievement and the level, and the XpLog total matches the character's XP.

### **R3.4: Achievements tab**

> * The server sends the board: started achievements (\[PROGRESSION\]ACHIEVEMENT\_SYSTEM, Display), closest to finished first, with each one's numbers in its own terms, and earned achievements newest first with the date earned in the player's time zone.  
> * Each started achievement shows its title, description, XP when it pays any, and a fill bar in its kind's theme color. Hovering, keyboard focus or a tap shows the numbers ("7/10"). A gentle line shows when nothing has started yet.  
> * **Done when:** started achievements show with the right numbers, earned ones are listed newest first with their dates, and the tab works at phone width in light and dark.

## **Round 4: The Daily Loop**

Round 4 covers backlog items B-041 (midnight days with a late-night window, decided 12/07/2026), B-009 (the logout ritual as End the day) and B-010 (Missed Day Entry), decided 12/09/2026. The rules are in \[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES v0.5, \[PROGRESSION\]STREAK\_SYSTEM v0.3 and \[PRODUCT\]LOGOUT\_RITUAL v0.6, with checks in \[QA\]EXPLOIT\_AND\_ABUSE\_CHECKLIST (EX-STREAK, EX-BACKFILL). Finishing yesterday's logout moved to Round 9, with automatic logout.  
Run each milestone the same way as Round 3, on its own branch, starting the session with: "Read CLAUDE.md and docs/IMPLEMENTATION\_SPEC.md. Build Milestone R4.1." R4.2, R4.3 and R4.4 change the database, so the live database is migrated after each is merged (npm run db:live:migrate).

### **R4.1: Midnight days rules library**

> * Pure functions with unit tests in src/server/game/gameDay.ts: a game date is the calendar date in the player's time zone; the late-night window (12:00 to 3:00 AM, its end in config.ts) and the date its question names; when a date closes (the end of its window); and the date after a time zone change, which never goes backward and lists any date it skips so that date can be passed over.  
> * Streak rules in src/server/game/streaks.ts: a day is judged only once it closes, and a passed-over date is neither marked nor missed.  
> * Missed Day Entry eligibility as a pure function: the 3 days before today (in config.ts), closed, on or after the day the character was created, not ended with End the day, not already filled in, and not passed over.  
> * The app keeps using the current day rules until R4.2. This milestone also removes docs/later/LOGOUT\_RITUAL.md: the weekly sync now writes the doc to docs/LOGOUT\_RITUAL.md.  
> * **Done when:** unit tests cover 11:59 PM, 12:30 AM with yes and with no, 3:00 AM exactly, a daylight saving change, a time zone move west (the date doesn't go back) and east (a skipped date is passed over), and the eligible-days list.

### **R4.2: Midnight days in the app**

> * Every game date comes from the new rules. Existing logs keep their stored game dates; nothing is moved.  
> * Late-night question: between 12:00 and 3:00 AM, logging asks "It's late. Did this happen on Monday, December 7?" The app sends only yes or no; the server checks the window and sets the date. A yes log uses that day's limits and counts only toward quests picked before midnight. The day that just ended keeps its corrections open until 3:00 AM.  
> * Streak judging and the new-day choice move to the first request after 3:00 AM.  
> * Time zone from the phone: the app sends the device's time zone when the character sheet loads. If it's valid and differs from the saved one, the server saves it straight away and returns a one-line notice ("Your time zone is now America/Chicago"). Bedtime and wake time changes also apply straight away.  
> * Waiting settings changes are retired: their rules, the once-per-day limit and the 20-hour minimum day. A migration applies any change still waiting, then drops the pending fields. CLAUDE.md's game day rules and glossary are updated.  
> * **Done when:** with a faked clock, logs at 11:50 PM and at 12:30 AM (yes, then no) land on the right dates (TC-STREAK-010); yesterday isn't judged before 3:00 AM; a new device time zone shows the notice; settings save straight away; and the live database is migrated after merging.

### **R4.3: End the day**

> * An "End the day" button on the character sheet opens with a recap of the day so far: quests completed and quests that moved forward, every activity logged, and the XP and achievements earned (buffs and debuffs join it in Round 6). The logout log ("What else did you do today?") follows, with quick picks and search, and skipping is always allowed. A short close then sums up the day: XP earned, quests completed and the streak. The player stays signed in; signing out stays in the account options.  
> * The server records each ended day once per character. Ending it again changes nothing, and logging still works afterward. Between 12:00 and 3:00 AM, End the day asks the same late-night question, so the ritual can close the day that just ended.  
> * **Done when:** ending the day shows the recap, the logout log and the close, logs from it count like any other log, the player is still signed in, and an ended day can't be filled in with Missed Day Entry.

### **R4.4: Missed Day Entry**

> * "Fill in a missed day" shows on the character sheet and in the logout log when eligible days exist. The server lists the days; the player picks one of them (the app never sends a date), adds that day's activities and saves them together in one request. The day is then closed to entry.  
> * The logs get that day's date and are marked as missed-day entries: quest progress skips them. They give full XP within that day's limits, and achievements and level-ups follow as usual. The streak is judged again from that day on: a Grace used that day is given back, and a streak the day broke is restored (\[PROGRESSION\]STREAK\_SYSTEM, Filled-In Days). Achievements already earned stay.  
> * **Done when:** EX-BACKFILL-003 to 006 pass; filling in a missed day 2 days back restores the streak it broke and gives its XP; a day 4 days back isn't listed; a quest active that day doesn't move; and filling the same day twice is refused.

## **Round 5: Attributes and Load Pools**

Round 5 covers backlog items B-011 (character creation intake), B-012 (attributes) and B-013 (load pools, diminishing returns and the room check), decided 12/12/2026. The rules are in \[PRODUCT\]CHARACTER\_CREATION v0.6, \[PROGRESSION\]ATTRIBUTES v0.4, \[PROGRESSION\]QUEST\_SYSTEM v0.4 and \[PRODUCT\]ACTIVITY\_CATALOG v0.4. Vitality is on hold (\[PROGRESSION\]ATTRIBUTES), so six attributes are built. Vitality's activities earn no attribute points and stay in the Recovery pool.  
Not in this round: Overtrained and Burnout Warning (debuffs, Round 6), attribute decay (Skill Upkeep at Level 13, Round 10), avatars (Round 11), interest scores and a first offer that leans toward interests (Round 8), and holding back Heavy versions for the exercise limitation (moved from Round 7 to the quest round, Q5, on 12/24/2026).  
Run each milestone the same way as Round 4, on its own branch, starting the session with: "Read CLAUDE.md and docs/IMPLEMENTATION\_SPEC.md. Build Milestone R5.1." R5.1 and R5.3 change the database, so the live database is migrated after each is merged (npm run db:live:migrate), and R5.3 also needs npm run db:live:seed for the new catalog columns. ATTRIBUTES now syncs to docs/ATTRIBUTES.md, so R5.1 also removes docs/later/ATTRIBUTES.md and its row in docs/README.md.

### **R5.1: Character creation intake**

> * Character creation adds screens 2 to 4 of \[PRODUCT\]CHARACTER\_CREATION, each question with its one-line reason: birth year (18 or older; under 18 stops with a short message), sex and weight (optional, with "Prefer not to say"; the weight unit starts from the device's region and weight is stored in kg), strength and cardio frequency, the exercise limitation question (a Yes shows the safety note), and 1 to 3 interests (the catalog's specializations, as chips grouped by category).  
> * Interests pre-fill the starter skills screen. They're saved for Round 8, with no interest scores yet.  
> * Characters made before Round 5 see a one-time "Complete your character" card on the character sheet with the same three screens. It doesn't block play.  
> * Settings show the answers. The player can change any of them and delete the optional ones. A changed answer applies from that day on.  
> * Database: the intake fields in CHARACTER\_CREATION (Data Needed) on the character, empty for existing characters until answered, and the picked interests.  
> * **Done when:** a new player answers the intake and sees starter skills pre-filled from their interests; a birth year under 18 stops creation; an existing character sees the card, can keep playing without it and answer it later; answers can be changed and optional ones deleted in settings; and the live database is migrated.

### **R5.2: Attribute and load pool rules library**

> * Pure functions with unit tests in src/server/game/attributes.ts, following \[PROGRESSION\]ATTRIBUTES. Every number goes in config.ts.  
> * Load and optimal load: a log's load (attribute points × amount ÷ the version's default amount); the optimal load from the attribute's level band; the starting optimal load from training frequency (Strength from strength frequency, Endurance from cardio frequency); and the age multiplier for Strength, Endurance and Dexterity, used for the credit ratio and pool fill only. With no answers: no age adjustment and a starting optimal load of 1\.  
> * Daily credit: the full, half and quarter bands, the Well-Paced bonus, and the attribute level from total credited points (levels 1 to 20, the totals in Attribute Levels). "In about N sessions": the points still needed ÷ the credit of one Well-Paced session.  
> * Load pools: Physical (Strength, Endurance, Dexterity), Mental (Knowledge, Focus, Charisma) and Recovery (the activities mapped to Vitality, never full), with pool load, pool optimal load and pool fill.  
> * Diminishing returns (\[PROGRESSION\]QUEST\_SYSTEM): the multiplier bands (100%, 50%, 25%, 10%); a log's multiplier as the average of the bands its own load covers; a quest's multiplier from its pool's fill leaving out the quest's own logs; and which pools are full for the room check.  
> * **Done when:** unit tests cover the worked example in ATTRIBUTES (30, 45, 60 and 90-minute sessions credit 1.2, 1.45, 1.5 and 1.75), the level totals (3, 8, 15 and so on to 1,249), each age band and training frequency, the example in QUEST\_SYSTEM (100%, then 50%, then 10%), a log split in two getting the same multiplier as one, and a Recovery pool that never fills.

### **R5.3: Attributes in the app**

> * The seed loads each activity's attribute and attribute\_points from the catalog.  
> * On every log action (logs, corrections, late-night logs and missed-day entries), the day's attribute credit is worked out again in the same locked transaction and saved per character, attribute and game date. A day's optimal load uses each attribute's level at the start of that day. When an earlier day changes, the days after it are credited again in order.  
> * Backfill: each character's past days are credited once, in order, and shown as one moment. A new column records when it ran: empty for existing characters, set for new ones (the same pattern as the achievements backfill).  
> * Character tab: the six attributes from Level 1, each with its level, a bar toward the next level, "Strength 4 in about 3 sessions" and one plain-language line from real logs (for example, that attribute's logs in the last 30 days). Describe actions, not personality (\[PROGRESSION\]ATTRIBUTES). An attribute level-up shows in the log's result.  
> * **Done when:** a 30-minute Light gym session at Strength 1 credits 1.2 and moves the bar; the same session split into two logs credits the same; a correction recalculates the day; a missed-day entry credits its day and the days after it; the backfill runs once and a second load gives nothing; and the live database is migrated and seeded.

### **R5.4: Diminishing returns and the room check**

> * Log XP: each log's character and mastery XP is multiplied by the average of the bands its load covers in its pool and rounded to whole numbers, before the per-activity limit and the 15 XP daily cap (\[PRODUCT\]ACTIVITY\_CATALOG). Recovery logs are never reduced. A log's XP is set when it's logged, and later logs never change it (decided 12/14/2026). A correction or a deleted log still works the day's later logs out again, so a log reduced because of a mistaken log gets its full pay back (decided 12/14/2026). The first R5.4 build works the whole day out again on every log action, so this needs a fix (backlog B-055).  
> * Quest XP: at completion, the quest's XP × the multiplier from its pool's fill leaving out its own logs, rounded to a whole number. It's set then, and a later correction doesn't change it.  
> * Room check: dealing and rerolls skip Standard cards whose pool is full today (fill of 1 or more), before the usual card order. Cards already dealt stay. The Recovery pool never fills, but its activities can run out, so an offer can have fewer cards than usual, and a slot with nothing left to deal stays empty until there's something to deal (decided 12/13/2026).  
> * When XP is reduced, the log's result or the quest moment says so in one gentle line.  
> * **Done when:** TC-QUEST-019 passes; the example in QUEST\_SYSTEM works in the app (100%, then 50%, then 10%); with Physical full, no Physical card is dealt or rerolled in, and cards already on show stay; a session split into two logs gets the same multiplier, weighted by load, as one log (log XP stays a flat amount per log, decided 12/13/2026); Recovery activities are never reduced; and the XpLog total matches the character's XP.

## **Quest Round: The Core Gameplay Loop**

The quest round comes between Round 5 and Round 6 (decided 12/24/2026, \[ROADMAP\]MVP\_PHASE\_2). It covers backlog items B-048 to B-050, B-052, B-053, B-055 to B-057, B-060 to B-063, B-067 to B-071 and B-075. The rules are in \[PROGRESSION\]QUEST\_SYSTEM v0.18, \[PRODUCT\]ACTIVITY\_CATALOG v0.11, \[PROGRESSION\]CHARACTER\_AND\_MASTERY v0.2, \[PROGRESSION\]ACHIEVEMENT\_SYSTEM v0.7 and \[PROGRESSION\]LEVEL\_UNLOCKS v0.5.  
Not in this round: Elite quests, upgrades and their rarity cap, and the 4th card (Round 7); interest points and Hide similar quests (Round 8).  
Run the milestones in order, each on its own branch, starting the session with: "Read CLAUDE.md and docs/IMPLEMENTATION\_SPEC.md. Build Milestone Q1." Q2 and Q4 to Q8 change the database, so the live database is migrated after each is merged (npm run db:live:migrate). Q2 and Q5 also need npm run db:live:seed. Each milestone updates the rules summary in CLAUDE.md for what it built.

### **Q1: Log XP sticks**

> * A new log works out only its own XP, using the logs already made that day: its load pool, the 2 rewarded logs per activity and the 15 XP daily cap. Logs already saved keep their XP (\[PRODUCT\]ACTIVITY\_CATALOG, Diminishing returns; backlog B-055).  
> * A corrected or deleted log works the day's later logs out again, in the order they were made. Earlier logs keep their XP.  
> * Late-night logs and Missed Day Entry follow the same rule. Attribute credit doesn't change: the whole day is still credited again.  
> * **Done when:** a new log never changes another log's XP; deleting a mistaken log gives a later, reduced log its full pay back; and the XpLog total still matches the character's XP.

### **Q2: The new catalog**

> * Before starting: prisma/data/activities.csv has 408 rows and includes the safety\_note and random\_pool columns. The weekly sync has to export both.  
> * The app and the seed read the CUPS unit, safety\_note and random\_pool.  
> * Water logs and their corrections, plus open water cards and active water quests, convert at 4.2 cups per liter.  
> * Retired activities (Sleep and Water on waking) can't be logged or dealt. Their history stays. An active Water on waking quest becomes a Water quest for 1 cup (decided 12/24/2026), and an open card for it is replaced with a new one.  
> * Stretching, yoga and foam rolling move to Recovery. Dexterity already credited from them stays, even if an old day is credited again (\[PROGRESSION\]ATTRIBUTES).  
> * A safety note shows on the quest card and on the log screen when the activity is picked. A take-care line follows after the activity is logged.  
> * Search shows exact alias matches first, then name matches, then partial alias matches (\[PRODUCT\]ACTIVITY\_CATALOG, Logging Flows).  
> * **Done when:** every test passes on main again; the seed loads 408 activities (402 active) and 41 skills; searching "PT" shows Physical therapy first; an old 1-liter log reads 4.2 cups; and the live database is migrated and seeded.

### **Q2b: The amount picks the version**

> * For activities whose versions add up (versions\_differ\_by is AMOUNT), the player enters only the amount. The version is the heaviest one whose default amount they reached, and anything below the Light default is Light. For the gym (30, 45 and 60 minutes), 20 and 44 minutes are Light, 45 is Moderate and 60 is Heavy (\[PRODUCT\]ACTIVITY\_CATALOG, Logging Flows; backlog B-076).  
> * Healthy eating and Home cooking still ask for the version, because two of their versions share the same default amount. Activities with separate versions (KIND) still ask too.  
> * The log form shows the version as the amount changes, such as "45 minutes: Gym \- Full session", along with that version's safety note if it has one. The same form is used for quick picks, Turn in, the logout log and Missed Day Entry.  
> * The rule is a pure function with unit tests in src/server/game/logging.ts. The server works out the version from the amount and ignores any version the app sends for these activities. XP, limits and quest progress then work as they do now. Quest cards don't change: a card's target never changes its version (decided 12/24/2026).  
> * Attributes: for these activities, a Light log's load stops at 2 and a Moderate log's at 3 while the amount is below the next version's default, so doing more never counts for less load (\[PROGRESSION\]ATTRIBUTES v0.9, Load). Credit already saved isn't worked out again at launch. A day that's credited again uses the new rule.  
> * Changing a log's amount picks its version again. Logs already saved keep theirs until they're edited.  
> * **Done when:** 20, 44, 45, 59 and 60 minutes at the gym log as Light, Light, Moderate, Moderate and Heavy; a request for a Heavy 10-minute gym session is saved as Light; Tennis, Healthy eating and Home cooking still ask which version; correcting a 60-minute gym log to 30 minutes gives a Light log's XP; 29 and 30 push-ups both have a load of 2; and for every activity where the amount picks the version, a bigger amount never has less load.

### **Q3: Quest card rules library**

> * Pure functions with unit tests in src/server/game/quests.ts, following \[PROGRESSION\]QUEST\_SYSTEM. Every number goes in config.ts. Nothing changes in the app yet.  
> * Dealing: Random, attribute and skill cards. The room check applies only to Random cards. Heavier versions fill an attribute or skill offer that runs short.  
> * Activities that wait to be chosen: CHOSEN activities stay out of Random and attribute cards until the player has changed a card into one and picked it, logged it or slotted its skill. Skill cards can always deal them.  
> * Modifying: which activities, versions and targets are allowed, the flat 10 XP, and one modified quest per activity per game day, counted when the card is picked, even if the quest is dropped later. A card set back to exactly what was dealt gets its original XP back.  
> * Sealed cards: which Heavy versions a player with an exercise limitation can't pick (\[PROGRESSION\]QUEST\_SYSTEM, What a card shows).  
> * Rerolls: 3 per slot per game day. A reroll with nothing new to deal is refused and isn't used up.  
> * Daily question and stale quests: when "Want fresh quests for today?" is due, and when a quest has gone 3 game days without moving.  
> * **Done when:** unit tests cover every rule above, including Tennis dealing its three versions at 10 XP each (TC-QUEST-022), with Tennis \- Match sealed for a player with an exercise limitation, and a quest last moved on Monday asking on Thursday.

### **Q4: The new quest log**

> * Before starting: update the Q3 rules library to match \[PROGRESSION\]QUEST\_SYSTEM v0.17 (decided 12/24/2026). The daily question is due only when an open slot has cards from an earlier day. An activity already in an active quest isn't dealt in any version. A raised target can't go above the activity's maximum amount per log.  
> * The first time the quest log opens on a new game day with cards from an earlier day in an open slot, it asks "Want fresh quests for today?" Yes replaces those cards and leaves any cards dealt today, and No keeps them. Active quests aren't touched.  
> * Each open slot shows its rerolls left, out of 3\. This replaces one reroll per card.  
> * Random cards leave out the activities that wait to be chosen. Earlier logs and skills already in slots count as chosen from the start.  
> * Each slot is its own panel with the quest's name, a wide progress bar and its numbers. An open slot shows its cards (B-052).  
> * The total of completed quests shows in the quest log and on the character sheet (B-071).  
> * Database: where an offer came from and its game date, the day's answer, the rerolls used in each slot that day, and the activities a player has chosen.  
> * **Done when:** TC-QUEST-004, 010 and 021 pass; Physical therapy is never dealt to a player who hasn't chosen it; and the live database is migrated.

### **Q5: Modify and create quests**

> * From Level 2, every card has a Modify button. The player finds an activity by attribute, by skill or by search, then picks the version and target, up to the activity's maximum amount per log.  
> * A changed card shows its old XP crossed out, then 10 XP, with a Reset card button. It says so when the quest will pay less because its load pool is full.  
> * Tapping an attribute or a skill on the character sheet offers "Create a quest for Strength" or "Create a quest for Tennis" and deals 3 cards for the first open slot. Picking one discards that slot's other cards. With no open slot, a "Quest log full" message leads to the quest log. A skill with no Standard quests, such as Camping, doesn't offer it. If a skill's only activity is already in an active quest, as Tennis can be, the app says there's already a quest for it. A card for an activity already in an active quest can't be picked, and the server refuses it too.  
> * For a player with an exercise limitation, sealed cards show greyed out with a small seal and their note, and can't be accepted. They can be rerolled or changed. The server refuses the pick too.  
> * A short guided walkthrough shows how the first time, and once for characters already past Level 2\. The next unlock line and the level-up moment name Modify quests at Level 2\.  
> * The Two Roads achievement (50 XP) joins the catalog. Quests completed before this round, and skill cards taken without changes, count as taken as dealt.  
> * Database: a card keeps its original quest and XP beside any change, plus the new achievement.  
> * **Done when:** TC-QUEST-020 and 022 to 025 pass; the server holds to EX-XP-007, 012, 017 and 018; a sealed card can't be picked, and can be once the answer is changed in settings; Two Roads pays once; and the live database is migrated and seeded.

### **Q6: Dropping and stale quests**

> * Any active quest can be dropped from the quest log. Its progress is lost, and the slot gets fresh Random cards.  
> * A Standard quest that hasn't moved for 3 game days asks "Still on your path?" on its panel, with Keep and Swap. Keep starts the 3 days again, and Swap works like a drop. The question never blocks play.  
> * The daily keep-or-swap choice goes away: its panel, its API route and its rules.  
> * Database: dropped quests, and the game dates of a quest's last progress and last keep. Quests already active count from their last progress, or from the pick.  
> * **Done when:** TC-QUEST-008 passes, apart from the interest cost, which comes in Round 8; a dropped quest's slot shows fresh cards; the old choice is gone; and the live database is migrated.

### **Q7: Hidden mastery**

> * Every log earns mastery XP for its skill, slotted or not, with the usual daily limits and diminishing returns (\[PROGRESSION\]CHARACTER\_AND\_MASTERY).  
> * Nothing shows while a skill isn't in a slot, and its mastery doesn't count toward achievements. An edit that lowers hidden mastery doesn't show a warning.  
> * Slotting a skill reveals everything it has earned in one moment, along with any mastery achievements it already qualifies for.  
> * Backfill: past logs made while a skill wasn't slotted get their mastery XP once. Skills already in a slot show theirs in one moment. The logs' character XP doesn't change.  
> * **Done when:** TC-SKILL-009 passes; the backfill runs once and a second load gives nothing; and the live database is migrated.

### **Q8: Editing logs**

> * Tapping a log in today's list opens it for editing: its activity, version (where the app asks for one, see Q2b) or amount, or deleting it. It keeps its original time and game date (\[PRODUCT\]ACTIVITY\_CATALOG, Log corrections).  
> * Logs behind a completed quest are no longer locked. If an edit leaves the quest short of its target, the quest is undone and its XP is taken back.  
> * An undone quest returns to its slot if that slot only shows cards. If the player has already picked a new quest there, the undone one is closed.  
> * Achievements an edit makes untrue are taken back with their XP, and can be earned again.  
> * The app warns before saving, and names what changes and the XP it takes back.  
> * Database: every changed field in the correction history, along with any quest or achievement it undid.  
> * **Done when:** TC-LOG-001 to 003 pass; EX-XP-015 and EX-ACH-001 hold, so undoing and finishing again pays once overall; the character level never drops; and the live database is migrated.

## **Round 6: Buffs, Debuffs and Sleep**

Round 6 covers backlog items B-014 (buffs and debuffs), B-015 (the sleep check-in and the Well Rested\! streak), B-066 (morning water) and B-077 (the Forged Weekly\! streak), decided 12/24/2026, and B-082 (the food trim), decided 12/25/2026. The rules are in \[PROGRESSION\]BUFFS\_DEBUFFS v0.4, \[PROGRESSION\]SLEEP\_SYSTEM v0.6, \[PROGRESSION\]STREAK\_SYSTEM v0.6 and \[PROGRESSION\]ATTRIBUTES v0.10.  
Not in this round: the Buff Opportunity Board and Wisdom Guides, imported sleep data, notifications (with the mobile app), the hydration and sleep achievements (a later round), and the look and sound of streaks at login (Round 11).  
Run the milestones in order, each on its own branch, starting the session with: "Read CLAUDE.md and docs/IMPLEMENTATION\_SPEC.md. Build Milestone R6.1." R6.1, R6.3, R6.4 and R6.5 change the database, so the live database is migrated after each is merged (npm run db:live:migrate). R6.3 also needs npm run db:live:seed. Each milestone updates the rules summary in CLAUDE.md for what it built. Docs that join docs/ in this round lose their old copy in docs/later/.

### **R6.1: Left from the quest round**

> * Mentor line: a card changed to another category gets a new line from that category's mentor. Reset card brings back the original line, so the database keeps both (\[PROGRESSION\]QUEST\_SYSTEM, Modifying a card).  
> * Cards from an attribute or a skill no longer lapse at midnight. They stay, with any changes, until they're used or replaced. Tapping the same attribute or skill again shows the cards already there. The daily question covers them, and Yes deals new cards from the same attribute or skill.  
> * Undone quests: a quest undone by a log edit returns to its slot, if that slot only shows cards, even when another quest for the same activity is active. A log then counts toward both. The warning no longer says the quest will be closed for that reason.  
> * **Done when:** TC-QUEST-020, 026 and 027 pass; a slot with a new quest still closes the undone one; and the live database is migrated.

### **R6.2: Buff and debuff rules library**

> * Pure functions with unit tests in src/server/game/effects.ts, following \[PROGRESSION\]BUFFS\_DEBUFFS. Every effect, strength, duration and cap goes in config.ts. Nothing changes in the app yet.  
> * Reading the catalog: effect\_rule with min, dailyMin and no condition. An unknown effect name stops the seed, except on retired activities, whose rows are skipped (the old Sleep rows still name Sleep Deprived).  
> * What's active: given a day's logs, the sleep rating and the moment something is logged, which buffs and debuffs apply. This covers the 4-hour clock, midnight, late-night logs, refreshing, and a buff that never boosts the log that earned it.  
> * Strength: the total for character XP and for one skill's mastery XP, with the \+25% cap first and debuffs after it.  
> * Debuffs: Burnout Warning from 600 minutes of Deep work in a day, and Overtrained from the day's strain for each attribute, with the attributes it strained.  
> * **Done when:** unit tests cover TC-BUFF-001, 002 and 004 to 008, every effect in the table, a buff still running after midnight, and a late-night log that uses the day before's buffs.

### **R6.3: Buffs and debuffs in the app**

> * Before starting: bring in the food trim (decided 12/25/2026, B-082). Vegetables, Fruit, Protein, Whole grains and fiber, Cut sugar and Mindful eating are retired the way Sleep was: past logs and XP stay. Healthy eating is now 1 meal, 2 meals or 3 meals, so the amount picks its version, and all three count toward Nourished. Home cooking still asks for the version.  
> * The tests on main fail until they match the new catalog, so update them first: the counts and the retired activities in catalog.test.ts (408 activities, 384 active), the activities that ask for a version in logging.test.ts (88 activities now go by the amount), and the Nourished cases in effects.test.ts, which used Snack. Update the line about Healthy eating in CLAUDE.md too.  
> * Open cards for a retired food replace themselves. A quest already picked for one can't be finished with that food after the seed, so finish any before seeding the live database.  
> * Log and quest XP use the effects active at that moment, after diminishing returns and before the daily limits. Each XpLog entry records the multiplier, and the XpLog total still matches the character's XP.  
> * An edited or deleted log works its buff and the day's later logs out again, in the same locked transaction. Completed quests keep their XP.  
> * Attributes: on a day the player is Overtrained, each strained attribute's credited points are cut by 25%. When an earlier day's logs change, the next day is credited again.  
> * Nothing is worked out for days before this milestone, so past logs don't start a debuff or change XP already paid. Players below Level 2 earn nothing.  
> * App: the Character tab lists active effects with what they do and the time left. A log's result says when a buff starts, and the day recap lists the day's buffs and debuffs. The Level 2 moment names status effects beside Modify quests.  
> * **Done when:** TC-BUFF-001 to 008 pass, apart from Well Rested, which comes in R6.4; EX-BUFF-001 to 004 and 006 hold; Missed Day Entry pays its normal XP; the seed loads 408 activities (384 active); and the live database is migrated and seeded.

### **R6.4: The sleep check-in**

> * From Level 2, the first visit of the day from 3:00 AM on shows the player's current streaks, then the check-in: Rough, Decent, Good or Great. It can be skipped, and stays on the character sheet until midnight. From R13.6c, it's asked once and no longer stays there.  
> * The app sends only the rating, and the server sets the day. There's one check-in for each character and game date.  
> * Decent, Good and Great give Well Rested at \+5%, \+10% or \+15%, and 5, 10 or 20 Sleep mastery XP. Rough gives nothing. The mastery stays hidden until Sleep is in a slot.  
> * A changed rating changes the buff from then on and corrects the mastery XP. XP already earned stays. From R13.6c, the first rating is final.  
> * **Done when:** TC-SLEEP-001 to 003 and TC-BUFF-001 pass; EX-STREAK-003, EX-STREAK-004 and EX-BUFF-005 hold; two check-ins sent at once pay once; and the live database is migrated.

### **R6.5: Well Rested\! and Forged Weekly\!**

> * The streak tables hold more than one streak, each with its own condition, period (day or week), target, messages and Ilyra's Grace. The main streak keeps its count, Grace and history.  
> * Well Rested\!: a day with a check-in of Decent or better earns a mark, judged from the first check-in.  
> * Forged Weekly\!: a week, Monday to Sunday, with 3 or more days of at least 30 minutes of Gym earns a mark. It's judged from 3:00 AM on Monday, and stays hidden until the first such week. Past weeks count, and filling in a missed day judges its week again.  
> * App: the streak card on the Character tab shows each streak the player has, and Forged Weekly\! also shows the week so far. Days judged together still give one moment. Achievements follow only the main streak.  
> * **Done when:** TC-STREAK-011 and 012 pass; the main streak is unchanged after the migration; a week with a passed-over date is judged correctly; and the live database is migrated.

## **Round 7: Elite Quests and Upgrades**

Round 7 covers backlog items B-016 (Elite quests and slots), B-017 (upgrades and rarity), B-018 (the 4th card), B-019 (the XP pacing check, done 12/25/2026 with no change to the numbers), B-083 (a time on every log), B-084 (one entry per activity, with no version tags) and B-085 (logs remember the last amount). The rules were decided 12/24 and 12/25/2026 and are in \[PROGRESSION\]QUEST\_SYSTEM v0.21, \[PROGRESSION\]LEVEL\_UNLOCKS v0.6 and \[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES v0.9.  
Not in this round: interest points, including the cost of a drop (on hold with Round 8 since 12/27/2026); the identity title and recap at Level 10 (Round 10); and currency, milestone quests and readiness checks on upgrades (after the MVP).  
Run the milestones in order, each on its own branch, starting the session with: "Read CLAUDE.md and docs/IMPLEMENTATION\_SPEC.md. Build Milestone R7.1." R7.4 was built before R7.3b. R7.5 finishes the round and needs only npm run db:live:seed. R7.1b, R7.2 and R7.4 change the database, so the live database is migrated after each is merged (npm run db:live:migrate). R7.2 and R7.3b also need npm run db:live:seed. R7.1 and R7.3 need neither. Each milestone updates the rules summary in CLAUDE.md for what it built.

### **R7.1: Elite and upgrade rules library**

> * Before starting: the catalog changed on 12/25/2026. 12 activities are no longer Elite quests, Water can also add Herbal tea, and 11 activities have "1 project" as their Elite target. All 563 tests on main pass with the new catalog, so none need updating.  
> * Pure functions with unit tests in src/server/game, following \[PROGRESSION\]QUEST\_SYSTEM. Every number goes in config.ts. Nothing changes in the app yet.  
> * Reading the catalog: elite\_target ("1 session", "1 project" or a number of sessions) and related\_activities. The seed stops if an Elite activity has no valid target or fewer than 2 related activities, or names a related activity that doesn't exist. There are 113 Elite activities: 19 with 1 session, 11 projects and 83 with 2 to 5 sessions.  
> * Elite slots: 1 from Level 5 and 2 from Level 20\.  
> * Elite cards: Random, attribute and skill offers, with no room check. Random and attribute cards roll 50 to 150 XP, and skill cards and modified cards pay a flat 50\. Modify changes only the activity. The limit of one modified quest per activity per game day counts Standard and Elite together.  
> * Progress: a session is one day, including a "1 session" quest and each related activity. A project adds up across days, in any version of its activity.  
> * Timer and wait: an Elite quest picked on a Friday ends when the next Friday closes at 3:00 AM. After a completed Elite quest, its slot gets new cards 3 game days later. Dropped and expired quests don't start the wait.  
> * Elite quest XP skips diminishing returns. Buffs and debuffs still apply.  
> * Upgrades: the roll for each level, what each rarity changes, the related activities it picks, and stepping down for the slot's cap and for sealed versions. An upgrade never makes a quest lighter.  
> * Also: the slot's cap after a drop, 7 days before a Rare or Epic quest goes stale, and 4 cards for each offer from Level 11\.  
> * **Done when:** unit tests cover every rule above, including TC-QUEST-018; a painting project finished by three Painting \- Session logs on different days; an Elite quest picked late on a Friday still running at 2:59 AM eight days later and over at 3:00 AM; a Rare gym upgrade offered as Uncommon to a player with an exercise limitation; an Epic Elite gym quest asking for 3 sessions of 45 minutes; and upgrade odds over many rolls matching \[PROGRESSION\]LEVEL\_UNLOCKS.

### **R7.1b: When it was done**

> * Every log has the time the player finished the activity (backlog B-083). The rules are in \[PROGRESSION\]BUFFS\_DEBUFFS v0.5, \[PRODUCT\]ACTIVITY\_CATALOG v0.16, \[PROGRESSION\]QUEST\_SYSTEM v0.22 and \[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES v0.10.  
> * The log form starts at Now, with one tap for This morning, This afternoon or another time. The same form is used for quick picks, Turn in and the logout log. Tapping a log lets the player change its time, and it keeps its game date. This morning fills in 9:00 AM and This afternoon 3:00 PM (both in config.ts), and neither is offered before that time.  
> * The server accepts a time in the current game day up to now, and until 3:00 AM also one in the day that just ended. A time before midnight answers the late-night question. Anything else is refused.  
> * Buffs and debuffs go by when things were done. A new log, a changed time or a deleted log works out again the effects on the logs done after it, in the same locked transaction, including any after midnight while a 4-hour buff still ran. Well Rested still starts at the check-in.  
> * A changed time, or a log added with an earlier one, never changes the order things are paid in: diminishing returns, the 2 rewarded logs and the 15 XP cap still go by when things were logged. Extra XP fits in what's left of the cap, so no other log loses any. Changing an amount or an activity works the day's later logs out again, as it does now.  
> * Completed quests are worked out again too when a buff they were paid with changes, up or down, using the effects active when the log that finished them was done. This replaces the R6.3 rule that they keep their XP. The app warns before a change that lowers what a quest paid.  
> * Quest progress counts an activity only if it was done after the pick. Changing a log's time can move a quest forward, or undo it with the usual warning. The form says when a time is too early for the quest being turned in.  
> * Missed Day Entry doesn't change. Logs already saved use the time they were made, and nothing already paid changes at launch.  
> * Database: the time an activity was done on a log, and changes to it in the correction history. No seed.  
> * **Done when:** TC-LOG-004 and 005, TC-QUEST-017, and TC-BUFF-007, 009 and 010 pass; EX-XP-014, EX-ACT-004, EX-BUFF-004 and EX-BUFF-007 hold; adding a log with an earlier time never lowers another log's XP; the XpLog total still matches the character's XP; and the live database is migrated.

### **R7.2: Elite quests in the app**

> * Elite slots open at Levels 5 and 20, for existing characters too, with Random Elite cards. Rerolls, the daily question, sealed cards and dropping work as they do for Standard slots. Modifying and creating Elite quests come in R7.3.  
> * An active Elite quest's panel shows its sessions or its amount, and the days left. Each part that isn't done yet has its own Turn in button.  
> * Logs, late-night logs and log edits move Elite quests forward and back. A completed one that an edit undoes returns to its slot with its time left, and the slot's wait is cancelled. If a quest runs out of time, it ends at the next visit with no penalty, and the slot gets new cards.  
> * After a completed Elite quest, the slot shows when its new cards arrive.  
> * Elite quests pay in full. Missed Day Entry never counts toward them.  
> * The next unlock line and the level-up moment name Elite quests at Level 5 and the second Elite slot at Level 20\.  
> * Database: the Elite target and related activities on an activity, the sessions on an objective, the game date an Elite quest ends on and a status for one that ran out of time, and the game date an Elite slot gets its next cards.  
> * **Done when:** TC-QUEST-002, 009, 018, 028 to 030 and 033 pass; EX-XP-014, 019 and 020 hold; Standard quests work as before; the XpLog total still matches the character's XP; and the live database is migrated and seeded.

### **R7.3: Choosing Elite quests, and the 4th card**

> * Elite cards have the Modify button. The player can change only the activity, and the card shows its old XP crossed out, then 50 XP, with a Reset card button.  
> * Tapping an attribute or a skill offers a Standard or an Elite quest when both kinds of slot are open. A skill with one Elite activity deals one card. Camping offers it only while an Elite slot is open.  
> * From Level 11, every offer deals 4 cards: Random, attribute and skill, Standard and Elite. Offers already open keep 3 until new cards are dealt. The next unlock line and the level-up moment name the 4th card.  
> * Database: no change expected.  
> * **Done when:** TC-QUEST-011, 031 and 032 pass, and EX-XP-007, 012 and 017 hold for Elite cards.

### **R7.3b: Simpler activities**

> * Light, Moderate and Heavy leave the player's view and keep working behind the scenes (backlog B-084), and the log form remembers the last amount (B-085). The rules are in \[PRODUCT\]ACTIVITY\_CATALOG v0.17 and \[PROGRESSION\]QUEST\_SYSTEM v0.23.  
> * R7.4 was built first (merged 12/27/2026), so this milestone also covers its screens: upgrade offers and upgraded quests say what to do and how much, with no version tags. The rarity tag and its color stay.  
> * Before starting: the catalog changed on 12/26/2026. Home cooking is now 1, 2 or 3 meals, and its Elite quest moves to the 1 meal version. Three tests in src/server/game/logging.test.ts expect the old catalog and need updating: two that say Home cooking asks for the version, and the one that counts the activities where the amount picks it (88 is now 89).  
> * Search, quick picks and the category lists show each activity once, by its own name. The Light, Moderate and Heavy tags are gone from search, the log form, today's logs, quest cards, Modify and quests.  
> * Activities whose versions are different actions (KIND) show once too. The form then asks which one was done, by name. It starts on the action the search matched, or else the one logged last.  
> * The form starts with the amount from the player's last log of the activity, or of the chosen action. The first time, it starts at the Light version's default, or the chosen action's. Turn in still starts with what the quest needs, so a 15-minute quest with 5 minutes logged starts at 10\. Editing a log shows that log's own amount.  
> * Quests say what to do and how much, on cards and in the quest log: "Run for 30 minutes", "Water: 6 cups", "Golf \- Driving range for 45 minutes". The 0 / 30 counter stays. Elite quests follow the same pattern, such as "Gym for 30 minutes" with 3 sessions.  
> * Modify on a Standard card: the target picks the version, and the server works it out. The lowest target is the Light version's default. A run raised to 60 minutes becomes Heavy, so it's sealed for a player with an exercise limitation. KIND activities still ask which action, with that action's default as the lowest target. Quests already picked and cards already changed stay as they are.  
> * Database: no migration. The seed brings in the Home cooking change.  
> * **Done when:** TC-LOG-006 and 007 and TC-QUEST-034 pass; EX-XP-007, EX-XP-012 and EX-ACT-004 hold; no screen shows Light, Moderate or Heavy as a tag; searching PT shows Physical therapy once; 1, 2 and 3 home-cooked meals log as Light, Moderate and Heavy; and the live database is seeded.

### **R7.4: Upgrades and rarity**

> * From Level 10, the server rolls once right after a pick and saves the result. Modified quests get no roll. If there's an offer, it shows what the quest would ask and pay, such as "Run for 30 minutes" instead of 15, with no version tags (R7.3b), and the player accepts it or keeps the quest.  
> * The offer is answered as part of accepting the quest, and the quest starts only then, so no quest has progress while an offer is open (decided 12/26/2026). An Elite timer starts then too. If the player leaves before answering, the quest log shows the same offer when they come back, and the slot's other cards can't be picked or rerolled until it's answered. Accepting checks it again for sealed versions.  
> * While an upgraded Elite quest asks for a related activity, no new card for it is dealt, but one already on show can still be picked, and one log then counts toward both (decided 12/26/2026).  
> * An accepted upgrade changes the quest's objectives and its rarity, and its XP is multiplied by 1.5, 2 or 3 when it's completed. Rarity shows in its color: grey, green, blue or purple.  
> * Dropping or swapping a quest caps its slot at that quest's rarity until a quest there is completed. Quests dropped before this milestone leave no cap.  
> * Rare and Epic Standard quests go stale after 7 game days instead of 3\.  
> * Database: the rarity of a quest, the saved upgrade offer until it's answered, and the rarity cap on a slot.  
> * **Done when:** TC-UPG-001 to 010 pass, apart from the interest score in TC-UPG-004, which is on hold; EX-XP-009, 010, 016 and 021 hold, apart from the interest cost; an undone quest returns with its rarity; the XpLog total still matches the character's XP; and the live database is migrated.

### **R7.5: Boxing**

> * Boxing joined the catalog on 12/27/2026 (backlog B-087): 3 new rows, FIT\_BOXING\_L, FIT\_BOXING\_M and FIT\_BOXING\_H. The app needs no other change.  
> * Tests on main fail until their counts match the new catalog. In catalog.test.ts: 411 activities, 387 of them active; 114 Elite activities, 84 of them with 2 to 5 sessions; and 66 active activities held back until they're chosen. In logging.test.ts: 90 activities where the amount picks the version.  
> * Database: no migration. The seed adds Boxing.  
> * **Done when:** all tests pass; searching boxing, heavy bag or kickboxing shows Boxing once; 15, 30 and 45 minutes log as Light, Moderate and Heavy, with no version tag shown; and the live database is seeded, with 411 activities (387 active).

## **Round 9: Automatic Logout and Finishing Yesterday**

Round 9 covers backlog item B-023. The rules were decided 12/27/2026 and are in \[PRODUCT\]LOGOUT\_RITUAL v0.13, \[PROGRESSION\]QUEST\_SYSTEM v0.26 (Elite quest timer), \[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES v0.13, \[PROGRESSION\]STREAK\_SYSTEM v0.8 and \[PROGRESSION\]SLEEP\_SYSTEM v0.9. Round 8 is on hold, so Round 9 follows Round 7\. Run the milestones in order, each on its own branch.  
Not in this round: the logout prompt, the login reminder and the streak-at-risk warning, which come with the mobile app; and anything that uses bedtime.

### **R9.1: Rules and records**

> * The rules as unit-tested functions: which day can be finished, and until when; the end of yesterday as the starting time for an added activity; the Elite quest that waits; the streak news that waits; and which days Missed Day Entry lists. The recap and form come in R9.2.  
> * Any yesterday the player didn't end can be finished, even one they never opened the app on, so the app doesn't record which days it was opened.  
> * The waiting rules stay off until R9.2, so an Elite quest still ends at 3:00 AM and Missed Day Entry still lists yesterday. Players see no change.  
> * Database: a record, one per character per day, of whether yesterday was finished or its question was skipped. A migration, no seed.  
> * **Done when:** unit tests cover every rule above, including a skipped date after a time zone change, a character created today, and an Elite quest whose last day was yesterday with and without End the day; the app behaves as before; and the live database is migrated.

### **R9.2: Finish yesterday in the app**

> * The first visit from 3:00 AM on asks about yesterday before anything else: before streaks, news of a broken streak or a used Grace, the sleep check-in and the stale quest question. The message names the day: "Monday closed before you ended it. Anything to add?" (draft wording).  
> * Yes opens yesterday's recap, then the log form, with each added activity's time at the end of yesterday. A review shows the list, then everything is saved in one request, up to 30 activities, followed by the normal close. Adding nothing still finishes the day. Nothing can be changed afterward, and a second attempt is refused.  
> * Skip puts the question away. A "Finish yesterday" link stays on the character sheet until midnight.  
> * The added activities count as if logged on time: quests that were active then, streaks and Graces, attributes, buffs and debuffs, and that day's limits. A quest dropped since then gets no credit.  
> * An Elite quest whose last day was yesterday waits. Only activities added to yesterday can complete it, and then its slot's 3-day wait starts from yesterday. Otherwise it ends when yesterday is finished or at midnight. If the player ended that day themselves, it ends at 3:00 AM as before.  
> * Missed Day Entry doesn't list yesterday while it can still be finished, and never lists a finished day.  
> * Database: no migration, no seed.  
> * **Done when:** TC-FINISH-001 to 006 pass; EX-BACKFILL-001 to 008 hold; TC-SLEEP-001 to 003 still pass with the new order; and the XpLog total still matches the character's XP.

## **Round 10: The Level Journey**

Round 10 covers backlog items B-024 (remaining level unlocks), B-025 (skill swaps), B-026 (identity titles) and B-028 (fading). The rules were decided 12/28/2026 and are in \[PROGRESSION\]LEVEL\_UNLOCKS v0.10, \[PROGRESSION\]CHARACTER\_AND\_MASTERY v0.4, \[PROGRESSION\]ATTRIBUTES v0.12 (Decay and Recovery) and \[PROGRESSION\]QUEST\_SYSTEM v0.28. Run the milestones in order, each on its own branch.  
Not in this round: avatars (Round 11), new unlocks for Levels 14, 17 and 19 (B-090, not designed yet), attribute-based titles, monthly reports and the Year in Review (after the MVP).  
Each milestone adds its unlock to the level-up screen and to the next unlock on the character sheet. A character already past an unlock's level when it goes live gets it at the next visit.

### **R10.1: Skill swaps and suggestions**

> * A player can swap the skill in a slot for any skill that isn't in one. The app asks to confirm and says the slot can be swapped again in 14 days. Filling an empty slot doesn't start the 14 days, so each slot's first swap is always open.  
> * The old skill keeps its mastery XP, out of sight, and still earns from logs. The new skill's mastery arrives in one moment, as when an empty slot is filled.  
> * Active quests for the old skill stay. An offer created from it becomes Random cards, and any other unpicked card for it is replaced. Neither uses a reroll, and the slot's rarity cap stays.  
> * An empty slot and the swap screen suggest up to 3 skills that aren't in a slot, by number of logs in the last 90 days.  
> * Database: when each slot was last swapped. A migration, no seed.  
> * **Done when:** TC-UNLOCK-001 to 003 pass, EX-XP-022 holds, and the live database is migrated.

### **R10.2: Identity titles and recaps**

> * The title shows on the character sheet from Level 10\. It follows the specialization with the most mastery XP from logs in the last 90 days, using the activity's own specialization and only skills in a slot. The sleep check-in doesn't count. If nothing was logged in the last 90 days and there's no title yet, use all logs.  
> * It's checked at the first visit of each game day and at Levels 10, 20 and 30\. On a tie, or with nothing logged, the title stays. A new title gets a moment.  
> * The titles for Levels 10, 20 and 30, from the Titles tab of the catalog spreadsheet:  
> * Fitness: Strength Training (Lifter, Ironworker, Ironclad); Cardio (Pathfinder, Long-Strider, Tireless Strider); Mobility & Flexibility (Mover, Flowing Mover, Master of Motion); Outdoor Training (Trekker, Trailblazer, Wayfarer).  
> * Health: Rest & Recovery (Rest Keeper, Night Warden, Keeper of Rest); Nutrition (Provisioner, Steward of the Table, Master Provisioner); Hydration (Waterbearer, Wellkeeper, Spring Warden); Mindfulness (Meditant, Stillwater, Sage of Stillness).  
> * Career: Productivity (Planner, Strategist, Grand Strategist); Leadership (Squad Leader, Captain, Commander); Communication (Speaker, Envoy, Ambassador); Technical Craft (Tinkerer, Artificer, Master Artificer); Career Growth (Journeyman, Guild Adept, Guildmaster).  
> * Education: Reading (Reader, Bookwyrm, Loremaster); Writing (Scribe, Chronicler, Master Scribe); STEM (Apprentice Arcanist, Arcanist, Archmage); Study & Research (Seeker, Scholar, Master Scholar); Languages (Linguist, Interpreter, Polyglot).  
> * Hobbies: Music (Musician, Bard, Virtuoso); Art & Crafts (Artisan, Craftsman, Master Artisan); Outdoors (Explorer, Ranger, Warden of the Wild); Sports (Competitor, Athlete, Champion); Games (Gamer, Tactician, Grandmaster).  
> * Recaps at Levels 10 and 20 show the title, quests completed, time logged, top skills, best streak and attributes gained. Each is saved when it's reached, opens once, and stays on the Achievements tab.  
> * Database: the current title and the saved recaps. A migration, no seed.  
> * **Done when:** TC-TITLE-001 and 002 and TC-RECAP-001 pass, and the live database is migrated.

### **R10.3: Daily focus**

> * From Level 7, after the other morning questions, the app asks which active quests are today's focus, up to 3\. It can be skipped, and it isn't asked when there are no active quests.  
> * The focus can be set or changed from the quest log until midnight. Focus quests show at the top of the quest log. A dropped quest leaves the focus, and a completed one stays, marked as done.  
> * The End the day recap, and the recap when finishing yesterday, show how each focus quest went. It pays no XP.  
> * Database: the focus quests of each game day. A migration, no seed.  
> * **Done when:** TC-FOCUS-001 and 002 pass, the morning's order from R9.2 still holds, and the live database is migrated.

### **R10.4: Skill upkeep**

> * From Level 13, attributes and the mastery of skills in a slot fade when they go unused. The first loss comes once 14 full game days have passed, then every 7 days: 2% of the total, or 1% for Knowledge. Neither drops below 75% of its best. Vitality is on hold and isn't part of this.  
> * The days start at the last log that counts, at Level 13 or when the skill was put in its slot, whichever is latest. For Sleep, a check-in of Decent or better counts as practice.  
> * A warning shows on the skill or attribute 3 days before the first loss.  
> * While it's below its best, what a log earns for it counts double, up to its best. Buffs and reductions apply first. Character XP is never doubled.  
> * Logs added, changed or deleted later work it out again, by the day they were done. Fading never takes back or repeats an achievement, and identity titles ignore both fading and the double.  
> * Database: what fading needs to be worked out again. A migration, no seed.  
> * **Done when:** TC-FADE-001 to 003 pass, EX-XP-023 holds, the XpLog total still matches the character's XP, and the live database is migrated.

### **R10.5: Kren's Codex**

> * The 8 entries are in \[PROGRESSION\]LEVEL\_UNLOCKS (Loremancer Kren's Codex), approved 12/28/2026. Use their text as written.  
> * A Codex screen, reached from the character sheet from Level 5, lists the open entries. One opens at each level from 5 to 12\. Each shows its title, Kren's text and its source.  
> * At Level 5, the level-up screen shows the Codex first, then names Elite quests briefly. The next time the player opens the quest log, a short introduction explains Elite quests, once. A player already past Level 5 doesn't get it.  
> * Database: no migration, no seed.  
> * **Done when:** TC-CODEX-001 passes.

## **Round 11: The New Look**

Round 11 covers backlog items B-002 (design system), B-003 (restyle), B-027 (avatars), B-058 (icons), B-059 (log cards show gains), B-072 (epic login) and B-081 (reward moments). The look was decided 12/28/2026 and is in \[ART\]VISUAL\_DIRECTION v0.3. Only the look changes in this round: no XP, limit or reward does. Run the milestones in order, each on its own branch.  
The drawings are in the art pack, which is in the repo's round-11-art folder (added 12/28/2026). Its README lists every file, the colors, the fonts and which activity uses which icon, and its screens folder has a picture of each screen. The names and numbers on those screens are samples, so where a screen and a rule disagree, the rule wins.  
Not in this round: a light mode, gear and cosmetics (B-031), music and sound (Round 12, B-091), icons for more single activities, the daily effort orbs (B-092) and the day's journey (B-093).

### **R11.1: The design system**

> * The theme changes to the Guild Hall at Night: the colors, fonts (Grenze for headings, Barlow for text), frames, buttons and bars in the art pack. They stay in globals.css, fonts.ts and the shared components, so no screen names a raw color or font.  
> * Dark only: the parchment light mode goes away, and the app looks the same whatever the device is set to (decided 12/28/2026). Google's sign-in button keeps Google's own dark style.  
> * Every screen gets the new look through the shared components, including the Round 9 and 10 screens (finishing yesterday, the daily focus, recaps, skill swaps and the Codex). The quest log follows its drawing, with the picked quest's details on parchment.  
> * Text has a contrast of at least 4.5 to 1, touch targets are at least 44 pixels, and nothing is cut off on a screen 320 pixels wide.  
> * CLAUDE.md stops listing avatars, the design system and the restyle as a later round.  
> * Database: no migration, no seed.  
> * **Done when:** TC-LOOK-001 passes, and the app's tests pass.

### **R11.2: Icons and log cards**

> * Each of the six attributes has an icon and a color. Vitality is on hold, so its activities use a neutral grey.  
> * Every activity shows an icon: its own if it has one (nine activities do), and otherwise the one for its type, which is the catalog's specialization (23 in all). Its color is the color of the attribute it trains. The app matches icons by activity group and specialization, so the catalog doesn't change.  
> * Icons show on the activity picker, log cards, quest cards and the quest log. Attribute icons also show on the character sheet.  
> * The app's own icons replace every emoji. One that isn't in the art pack is drawn in the same style.  
> * A log card shows the attribute points and any mastery-up it gave, with a bar that fills, and no XP. The day's XP from logs shows once, as a green, gently glowing total next to Today's logs, and the line about a log that paid less moves there (B-059, \[PRODUCT\]ACTIVITY\_CATALOG).  
> * Database: no migration, no seed.  
> * **Done when:** TC-ICON-001 and TC-LOG-008 pass, and no emoji is left in the app.

### **R11.3: Avatars**

> * Character creation asks for an avatar on the same screen as the name. There are six full-body starters, and one is required (\[PRODUCT\]CHARACTER\_CREATION v0.16).  
> * An existing character picks one at its next visit, once, after any moments and morning questions.  
> * The player can switch avatars in Settings at any time, for free (decided 12/28/2026).  
> * The look follows the highest level reached: plain cloth from Level 1, leather and a cloak from Level 10, steel and a long cape from Level 20, and gold with a glow from Level 30\. The level never drops, so the look never goes back.  
> * The avatar stands in an arch in the middle of the character sheet, with three attributes on each side. It changes nothing but looks: it has no effect on quests, XP or the title.  
> * Database: which avatar the character uses, empty for existing characters until they pick. A migration, no seed.  
> * **Done when:** TC-AVATAR-001 and 002 pass, EX-LVL-002 holds, and the live database is migrated.

### **R11.4: Reward screens**

> * A finished quest gets a full screen over the summit painting, with the avatar, the quest's name, one bar for each gain, any buff it started and one button. The bars come in this order: character XP, mastery, then the attribute. Each fills from where it was to where it is now. Mastery and attribute gains are the ones from the log that finished the quest.  
> * A level-up gets its own, bigger screen with the new level, its tier at Levels 10, 20 and 30, what it unlocks, a new title and the avatar's new look. At Levels 10 and 20 its button opens the recap.  
> * When several things happen at once, they play one after another in today's order. Achievements, streak news and mastery-ups keep their smaller card, in the new look.  
> * An ordinary log gets only the quick bar fill on its card (decided 12/25/2026).  
> * When the device asks for reduced motion, bars and screens show their final state with no animation. Sound waits for Round 12\.  
> * Database: no migration, no seed.  
> * **Done when:** TC-REWARD-001 and 002 pass.

### **R11.5: The daily login**

> * The first visit of each game day opens on the login screen: the streak fire, the main streak's count, how many days until the fire grows, Well Rested\! and Forged Weekly\! when they're running, and a Begin the day button.  
> * It comes after the question about yesterday and before everything else: streak news, a waiting recap, the sleep check-in and the daily focus. Their order doesn't change.  
> * The fire grows when the main streak reaches 3, 7, 30 and 100 days. After a streak ends, the next one starts with the small flame again (decided 12/28/2026). The same flame shows beside the streak on the character sheet.  
> * With no main streak running, the login screen shows an unlit brazier that invites the player to light it with a log (decided 12/28/2026). Well Rested\! and Forged Weekly\! still show when they're running.  
> * It earns nothing and doesn't count as activity: the streak still needs a log (\[PROGRESSION\]STREAK\_SYSTEM, Display).  
> * Database: the game date the login screen last showed. A migration, no seed.  
> * **Done when:** TC-STREAK-013 passes, EX-STREAK-007 holds, and the live database is migrated.

### **R11.6: Say less**

> * The app's text gets shorter on every screen, following Core Design Principle \#5 in \[PRODUCT\]CORE\_DESIGN\_PRINCIPLES (B-096, decided 12/28/2026).  
> * The approved list is below, under R11.6: The approved lines (approved 12/29/2026). It covers the screens as they are after R11.5. Change only the lines on it, and tell Travis about any other long line instead of rewriting it.  
> * Most reasons move behind a tap on the line they explain, using one shared component. It works with a keyboard and a screen reader, and it's at least 44 pixels to touch.  
> * Lines that explain how something works show in full the first time and short after that, on each device (decided 12/29/2026).  
> * Health and safety lines, privacy lines and warnings before something is deleted or taken back keep their full wording. So does the connection error (decided 12/29/2026).  
> * Tests that check exact text are updated to match. From then on, every new screen follows the same rules.  
> * Versions the list doesn't have, decided during the build (12/29/2026): the next unlock (38 and 39\) shows the first thing the level brings, such as "Level 3: a new quest slot", with the full line behind the tap. On a past day, 57 and 58 say "\[Guitar\]: quests only from here" and "Activity XP is full for that day". On the finished quest screen, 59 is short too. A buff still running after something done earlier (68 and 69\) names its times, such as "Focused: \+10% XP, 2:00 PM to 6:00 PM".  
> * Details from the build: text shown the first time stays in full for that whole visit. Where a browser keeps nothing, it shows in full each time the app is opened. After a Rough night, line 46 has the same tap as line 45\.  
> * Database: no migration, no seed.  
> * **Done when:** TC-LOOK-002 passes, and every line on the approved list is in the app.

### **R11.6: The approved lines**

Travis approved this list on 12/29/2026. Each line shows the text in the app after R11.5, then its shorter version. Square brackets mark the parts that change, such as a number, a day or a skill. Where a reason moves behind a tap, its text is given. "Full text the first time only" means once on each device. Number 110, the connection error, was left out on purpose: it keeps its full wording, because it tells people what to do.

> * 1\. Sign-in. Now: "Your real life is the game world. Every walk, study block and gym session moves your adventurer forward." Shorter: "Every walk, study block and workout moves your adventurer forward." The rest is dropped.  
> * 2\. Sign-in. Now: "New here? Your character awaits. Returning? Your quest log is right where you left it." Shorter: no line at all.  
> * 3\. Create character. Now: "Your avatar stands on your character sheet. It's only a look, and you can switch any time in Settings." Shorter: "Switch any time in Settings." The rest is dropped.  
> * 4\. Create character. Now: "Your age helps us pace workouts so you recover well." Shorter: "Helps us pace your workouts."  
> * 5\. Create character. Now: "Saved for hydration and nutrition targets later on. It doesn't change your training." Shorter: "For hydration and nutrition targets later on." Behind a tap: It doesn't change your training.  
> * 6\. Create character. Now: "Answer for how things are now. It tells us how much training is right for you, so your usual workout never counts as too much." Shorter: "Answer for how things are now." Behind a tap: It tells us how much training is right for you, so your usual workout never counts as too much.  
> * 7\. Create character. Now: "Gym, bodyweight or climbing. It sets where your Strength training starts." Shorter: "Gym, bodyweight or climbing." Behind a tap: It sets where your Strength training starts.  
> * 8\. Create character. Now: "Walking, running, cycling, swimming or sports. It sets where your Endurance training starts." Shorter: "Walking, running, cycling, swimming or sports." Behind a tap: It sets where your Endurance training starts.  
> * 9\. Create character. Now: "Pick 1 to \[3\]. They help us suggest skills and quests you'll enjoy." Shorter: "Pick 1 to \[3\]. They shape your skills and quests."  
> * 10\. Create character. Now: "Pick 1 to \[5\] skills you want to master, from any part of life. Your quests are drawn from them first. Any slots you leave open can be filled later, whenever you're ready." Shorter: "Pick 1 to \[5\] skills to master." Behind a tap: Your quests are drawn from these first. You can fill open slots later.  
> * 11\. Create character. Now: "We started you off from your interests. Tap any to remove it." Shorter: "Picked from your interests. Tap to remove."  
> * 12\. Create character. Now: "Each day of your adventure runs from midnight to midnight, local time. This comes from your device and keeps up with you when you travel." Shorter: "Your days run midnight to midnight." Behind a tap: Your time zone comes from your device and keeps up with you when you travel.  
> * 13\. Create character. Now: "Your standing target for rest. It doesn't change when your day begins, and you can change it later." Shorter: "Your target for rest. Change it any time." Behind a tap: It doesn't change when your day begins.  
> * 14\. Avatar question. Now: "Give your character a face. It's only a look, and you can switch any time in Settings." Shorter: "Give your character a face. Switch any time in Settings." The rest is dropped.  
> * 15\. Settings. Now: "It's only a look, so switch as often as you like. Your level, title and quests stay the same." Shorter: "Switch as often as you like." Behind a tap: It's only a look. Your level, title and quests stay the same.  
> * 16\. Settings. Now: "Your usual sleep. It applies straight away and doesn't change when your day begins: that's always midnight, in the time zone of your device." Shorter: "Your usual sleep. It applies straight away." Behind a tap: Your day always begins at midnight, in the time zone of your device.  
> * 17\. Settings. Now: "You're signed in with Google. Your character and quests will be here when you return." Shorter: "Signed in with Google." The rest is dropped.  
> * 18\. Settings. Now: "Only you can see these. A changed answer counts from today on, and past days stay as they were." Shorter: "Only you can see these. Changes count from today on." Behind a tap: Past days stay as they were.  
> * 19\. Character. Now: "\[Mon, Dec 28\] · \[1,240\] XP earned in total · \[18\] quests completed" Shorter: "\[Mon, Dec 28\] · \[1,240\] XP · \[18\] quests"  
> * 20\. Character. Now: "A few questions, so your training fits you. Answer whenever you're ready." Shorter: "A few questions, so your training fits you." The rest is dropped.  
> * 21\. Character. Now: "Log any activity today to light your fire." Shorter: "Log anything today to light it."  
> * 22\. Character. Now: "Your fire is lit. Log any activity today to keep it burning." Shorter: "Log anything today to keep it burning."  
> * 23\. Character. Now: "Log any activity today to keep your streak going." Shorter: "Log anything today to keep it going."  
> * 24\. Character. Now: "Today counts toward your streak." Shorter: "Today counts."  
> * 25\. Character. Now: "Last night counts toward your streak." Shorter: "Last night counts."  
> * 26\. Character. Now: "A check-in of Decent or better keeps your streak going." Shorter: "Decent or better keeps it going."  
> * 27\. Character. Now: "Rough nights happen. Tonight is another chance." Shorter: "Tonight is another chance."  
> * 28\. Character. Now: "\[3\] of \[3\] this week. This week counts toward your streak." Shorter: "\[3\] of \[3\] this week" beside a check mark.  
> * 29\. Character. Now: "\[2\] of \[3\] this week. Each day with 30 minutes at the gym counts." Shorter: "\[2\] of \[3\] this week" Behind a tap: Each day with 30 minutes at the gym counts.  
> * 30\. Character. Now: "Ilyra, goddess of the dawn, rewards those who keep showing up. Each Grace you hold covers one missed \[day\], so your streak lives on." Shorter: "Each Grace covers one missed \[day\]." Full text the first time only.  
> * 31\. Character. Now: "No buffs right now. Meditate, train or spend time outdoors, and what you do next earns more." Shorter: "No buffs right now." Behind a tap: Meditate, train or spend time outdoors, and what you do next earns more.  
> * 32\. Character. Now: "\[Sunday\] is open until midnight, and it still counts." Shorter: "Open until midnight."  
> * 33\. Character. Now: "Did something on \[Sat, Dec 26\] that isn't here yet? It still counts." Shorter: "Something missing on \[Sat, Dec 26\]? It still counts."  
> * 34\. Character. Now: "Did something in the last few days that isn't here yet? It still counts." Shorter: "Something missing lately? It still counts."  
> * 35\. Character. Now: "Choose how the quest you accepted begins." Shorter: "Choose how it begins."  
> * 36\. Character. Now: "Add what's left to tell, then see how your day went." Shorter: no line at all. Full text the first time only.  
> * 37\. Character. Now: "You've ended today. Anything else you do still counts." Shorter: "Day ended. New logs still count."  
> * 38\. Character. Now: "Next unlock: Level \[5\] brings \[4\] cards to choose from in every new quest offer" Shorter: "Level \[5\]: \[4\] cards per offer" Behind a tap: The full line, with everything the level brings.  
> * 39\. Character. Now: "Next unlock: Level \[13\] brings skill upkeep, where unused skills slowly fade" Shorter: "Level \[13\]: skill upkeep" Behind a tap: The full line, with everything the level brings.  
> * 40\. Attributes. Now: "\[9\] logs in the last \[30\] days, \[4.5 hours\] in all. Up from \[1\]." Shorter: "\[9\] logs in \[30\] days, \[4.5 hours\]. Up from \[1\]."  
> * 41\. XP bar. Now: "\[40\] XP owed from a corrected log. Earn it back, and your progress toward the next level resumes." Shorter: "\[40\] XP owed" Behind a tap: It's from a corrected log. Earn it back, and your progress toward the next level resumes.  
> * 42\. Achievements. Now: "Your deeds will be recorded here. Complete quests, keep your streak and grow your skills, and the achievements you're working toward will appear." Shorter: "Your achievements will appear here." The rest is dropped.  
> * 43\. Codex. Now: "The Codex is still sealed. Keep leveling up, and Kren will open it to you." Shorter: "Still sealed. Kren opens it as you level up."  
> * 44\. Sleep check-in. Now: "One tap is all it takes, any time before midnight." Shorter: no line at all. Full text the first time only.  
> * 45\. Sleep check-in. Now: "Well Rested: \[+10% XP\]. Change it any time before midnight, and it counts from your next deed." Shorter: "Well Rested: \[+10% XP\]" Behind a tap: Change it any time before midnight. It counts from your next log.  
> * 46\. Sleep check-in. Now: "Rough nights happen to every adventurer. Go gently today." Shorter: "Rough nights happen. Go gently today."  
> * 47\. Daily focus. Now: "Choose up to \[3\] quests to keep in sight." Shorter: "Choose up to \[3\]."  
> * 48\. Daily focus. Now: "You've already finished \[1\]. Choose up to \[2\] more." Shorter: "\[1\] done. Choose up to \[2\] more."  
> * 49\. Daily focus. Now: "Keep up to \[3\] quests here until midnight" Shorter: "Up to \[3\] quests" Full text the first time only.  
> * 50\. Log. Now: "Nothing logged yet today. Every step counts." Shorter: "Nothing logged yet." The rest is dropped.  
> * 51\. Log. Now: "Filled in with what your quest still needs. Change it if you did a different amount." Shorter: "What your quest still needs." Full text the first time only.  
> * 52\. Log. Now: "Up to \[120 minutes\] in one log." Shorter: "Up to \[120 minutes\]"  
> * 53\. Log. Now: "You've logged this activity \[twice\] \[today\]. Log another? Total \[today\]: \[3\]." Shorter: "Logged \[twice\] \[today\]. Add another?"  
> * 54\. Log. Now: "This day is still open for a little while, so you can change its logs." Shorter: "Still open for changes."  
> * 55\. Log. Now: "Nothing matches that yet. Try another word, or browse below." Shorter: "No match. Try another word, or browse below."  
> * 56\. Log. Now: "That's more than one log can hold (up to \[120 minutes\]). Split a long session into more than one log." Shorter: "One log holds up to \[120 minutes\]. Split longer sessions."  
> * 57\. Log. Now: "You've already earned XP twice today from \[Guitar\]. Anything past that goes toward quests only." Shorter: "\[Guitar\]: quests only from here" Behind a tap: You've already earned XP twice today from \[Guitar\], so anything past that goes toward quests.  
> * 58\. Log. Now: "You've earned today's character XP from activities. Quests can still give more." Shorter: "Activity XP is full for today" Behind a tap: You've earned today's character XP from activities. Quests can still give more.  
> * 59\. Log. Now: "Your \[body\] has done more than a full day's work, so \[some of these logs\] gave less XP. Rest is part of the journey too." Shorter: "Less XP: your \[body\] needs rest" Behind a tap: The full line as it is now.  
> * 60\. After a log. Now: "Level up\! You reached Level \[5\]." Shorter: "Level \[5\]\!"  
> * 61\. After a log. Now: "New skill\! \[Guitar\] reached Mastery 1." Shorter: "New skill: \[Guitar\]"  
> * 62\. After a log. Now: "Mastery up\! \[Guitar\] reached Mastery \[3\]." Shorter: "\[Guitar\]: Mastery \[3\]\!"  
> * 63\. After a log. Now: "Attribute up\! \[Strength\] is now \[4\]." Shorter: "\[Strength\]: \[4\]\!"  
> * 64\. After a log. Now: "New quest cards await in your quest log." Shorter: "New quest cards are ready."  
> * 65\. After a log. Now: "Your \[Running\] quest is back in your quest log, with the progress it still has." Shorter: "Your \[Running\] quest is back in your quest log." The rest is dropped.  
> * 66\. After a log. Now: "Your \[Running\] quest now pays \[8\] XP instead of \[10\]." Shorter: "\[Running\] quest: now \[8\] XP, was \[10\]"  
> * 67\. After a log. Now: "That day has now closed, so this counts for today." Shorter: "That day closed, so this counts for today."  
> * 68\. After a log. Now: "\[Focused\] begins: \[+10% XP\] \[until 4:00 PM\]. It starts with your next deed." Shorter: "\[Focused\]: \[+10% XP\] \[until 4:00 PM\], from your next log"  
> * 69\. After a log. Now: "\[Focused\] ran from \[2:00 PM\] to \[4:00 PM\]: \[+10% XP\] for what you did in that time." Shorter: "\[Focused\]: \[+10% XP\], \[2:00 PM\] to \[4:00 PM\]"  
> * 70\. Quest log. Now: "Quest accepted. Activities you log from now on count toward it." Shorter: "Quest accepted. Logs count from now on."  
> * 71\. Quest log. Now: "Some of your cards are from an earlier day. Trade them for new ones, or keep them. Quests you've accepted stay either way." Shorter: "Quests you've accepted stay either way." Behind a tap: Some of your cards are from an earlier day. Trade them for new ones, or keep them.  
> * 72\. Quest log. Now: "This quest has been waiting for you. Keep it for as long as you like, or swap it for new cards." Shorter: "Keep it, or swap it for new cards." The rest is dropped. "Swapping lets its progress go." stays in full.  
> * 73\. Quest log. Now: "This quest begins once you've answered its upgrade." Shorter: "Waiting for your answer."  
> * 74\. Quest log. Now: "You've earned a breather. New Elite quest cards arrive on \[Jan 3\]." Shorter: "New Elite cards on \[Jan 3\]."  
> * 75\. Quest log. Now: "No Elite quests are left to offer right now. New ones arrive as your other quests move on." Shorter: "No Elite quests right now." Behind a tap: New ones arrive as your other quests move on.  
> * 76\. Quest log. Now: "You've done so much today that no new quests are left to offer. Fresh ones arrive with the new day." Shorter: "That's all for today. New quests tomorrow." Behind a tap: You've done so much today that no new quests are left to offer.  
> * 77\. Quest log. Now: "Today's session is done. Each day counts once, so the next one waits for tomorrow." Shorter: "Today's session is done." Behind a tap: Each day counts once, so the next one waits for tomorrow.  
> * 78\. Quest log. Now: "Did more on \[Sunday\] than you logged? Add it before midnight, and it can still complete this quest. What you do today can't." Shorter: "Did more on \[Sunday\]? Add it before midnight." Behind a tap: It can still complete this quest. What you do today can't.  
> * 79\. Quest cards. Now: "Rerolls left today: \[2\] of \[3\]" Shorter: "Rerolls: \[2\] of \[3\]"  
> * 80\. Quest cards. Now: "Your \[body\] has already done a full day's work, so this quest will pay less today." Shorter: "Pays less today" Behind a tap: The full line as it is now.  
> * 81\. Quest cards. Now: "You're already on a quest for this activity. Finish or drop that one first, then this card can be yours." Shorter: "You're already on this quest. Finish or drop it first."  
> * 82\. Quest cards. Now: "You've already shaped a quest from this activity today. Choose another, or come back tomorrow." Shorter: "Already used today. Choose another activity."  
> * 83\. Quest upgrade. Now: "This quest can become a greater one. It asks for more and pays more. Choose how it begins." Shorter: "Asks for more, pays more." Full text the first time only.  
> * 84\. Quest upgrade. Now: "The upgrade it was offered isn't open to you right now, so it begins as you picked it." Shorter: "It begins as you picked it." Behind a tap: The upgrade it was offered isn't open to you right now.  
> * 85\. Modify a card. Now: "Any change makes it a flat \[10\] XP. Reset card brings back the quest you were dealt." Shorter: "Any change makes it \[10\] XP." Behind a tap: Reset card brings back the quest you were dealt.  
> * 86\. Modify a card. Now: "You can change an Elite quest's activity, but not its target." Shorter: "You can change the activity, not the target."  
> * 87\. Modify a card. Now: "Nothing matches that yet. Try another word, or look by attribute or skill." Shorter: "No match. Try another word, or look by attribute or skill."  
> * 88\. Create a quest. Now: "Tap an attribute or a skill on your character sheet to create a quest for it." Shorter: "Tap an attribute or skill on your character sheet."  
> * 89\. Create a quest. Now: "The one you accept fills your first open \[quest\] slot. These cards wait here until you're ready." Shorter: "Fills your first open \[quest\] slot." Behind a tap: These cards wait here until you're ready.  
> * 90\. Create a quest. Now: "Those cards are no longer on the table. New ones are ready when you are." Shorter: "Those cards are gone. New ones are ready."  
> * 91\. Skill slots. Now: "\[Guitar\] keeps its mastery, out of sight, and still grows whenever you log it. You'll see it all again when it's back in a slot." Shorter: "\[Guitar\] keeps its mastery and still grows." Behind a tap: It's out of sight until it's back in a slot.  
> * 92\. Skill slots. Now: "Quests you've accepted for \[Guitar\] stay. Cards for it that you haven't picked make way for others." Shorter: "Its accepted quests stay." Behind a tap: Cards for it that you haven't picked make way for others.  
> * 93\. Skill slots. Now: "No skills match that yet. Try another word, or browse below." Shorter: "No match. Try another word, or browse below."  
> * 94\. End the day. Now: "Nothing is written for \[today\] yet. Anything you add below joins your chronicle." Shorter: "Nothing written for \[today\] yet." The rest is dropped.  
> * 95\. End the day. Now: "Add anything you haven't logged yet. Nothing more to add? That's fine too." Shorter: "Nothing more to add? That's fine." The rest is dropped.  
> * 96\. End the day. Now: "Nothing is logged for \[today\] yet. Any activity you add will count toward your streak." Shorter: "Nothing logged yet. Anything you add counts toward your streak."  
> * 97\. End the day. Now: "Rest well, \[Rowan\]. If you remember another deed, you can still log it." Shorter: "Rest well, \[Rowan\]. You can still log more."  
> * 98\. End the day. Now: "\[Sun, Dec 27\] has closed, and its deeds are safe in your chronicle. A new day has begun." Shorter: "\[Sun, Dec 27\] is closed and safe. A new day has begun."  
> * 99\. Finish yesterday. Now: "\[Sunday\] closed before you ended it. If you did something that isn't written down yet, it still counts." Shorter: "Did something \[Sunday\] that isn't logged? It still counts."  
> * 100\. Finish yesterday. Now: "Add anything you didn't log. It counts as if you'd logged it on time, quests included. Nothing to add? That's fine too." Shorter: "Add anything you didn't log. It counts in full, quests included." The rest is dropped.  
> * 101\. Finish yesterday. Now: "You're adding nothing more to \[Sunday\]. That's fine too." Shorter: "Nothing more for \[Sunday\]."  
> * 102\. Finish yesterday. Now: "Yesterday is already written in your chronicle. There's nothing left to finish." Shorter: "Yesterday is already finished."  
> * 103\. Finish yesterday. Now: "Nothing was logged that day, and Ilyra's Grace kept your streak alive." Shorter: "Ilyra's Grace kept your streak alive."  
> * 104\. Finish yesterday. Now: "Nothing was logged that day. Any deed today begins a new streak." Shorter: "Log anything today to begin a new streak."  
> * 105\. Missed day. Now: "Your deeds still happened, even if they weren't written down. Which day do you want to fill in?" Shorter: "Which day do you want to fill in?" Full text the first time only.  
> * 106\. Missed day. Now: "Add everything you remember, then save it all together. These deeds earn XP and count toward your streak, but not toward quests." Shorter: "Add it all, then save. It counts for XP and your streak, not quests."  
> * 107\. Missed day. Now: "Every recent day is already written in your chronicle. Nothing is missing." Shorter: "Nothing is missing."  
> * 108\. Missed day. Now: "That day counts now, but a later day with nothing logged still ended that streak." Shorter: "That day counts now, but a later empty day still ended that streak."  
> * 109\. Missed day. Now: "That day counts now, and the Grace it used is yours again." Shorter: "That day counts now, and you got its Grace back."  
> * 111\. Errors. Now: "There's already a quest for \[Guitar\] in your quest log. Finish or drop that one, then create another." Shorter: "You already have a \[Guitar\] quest. Finish or drop it first."  
> * 112\. Errors. Now: "This slot's rerolls are used up for today. Pick a card, or come back tomorrow for more." Shorter: "No rerolls left today." The rest is dropped.  
> * 113\. Errors. Now: "There's no other quest to deal right now, so your reroll is safe. Pick one of these cards, or modify it." Shorter: "No other cards right now. Your reroll is safe." The rest is dropped.  
> * 114\. Errors. Now: "That activity is already in one of your quests or on another of your cards. Choose another." Shorter: "You already have that one. Choose another."  
> * 115\. Errors. Now: "Every \[quest\] for \[Guitar\] is already on your open cards. You'll find them in your quest log." Shorter: "Every \[quest\] for \[Guitar\] is already on your cards." The rest is dropped.  
> * 116\. Errors. Now: "No Elite slot is open right now. Your quest log shows when the next one is." Shorter: "No Elite slot is open right now." The rest is dropped.  
> * 117\. Errors. Now: "The night isn't over yet. The check-in opens at 3:00 AM." Shorter: "The check-in opens at 3:00 AM." The rest is dropped.

## **Round 12: Your Own Activities and New Unlocks**

Round 12 covers backlog items B-100 (log for another day), B-088 (create your own activity), B-089 (the fitness streak and weight training) and B-091 (music and sound). The rules were decided 12/28/2026 and are in \[PRODUCT\]ACTIVITY\_CATALOG v0.22 (Your Own Activities) and \[PROGRESSION\]STREAK\_SYSTEM v0.15. It comes after Round 11\. Run the milestones in order, each on its own branch.  
Not in this round: the guild doors and hall (Round 13), quest chains (Level 19, Round 14), Elite quests from a player's own activity, AI matching, and changing past weeks of the fitness streak.

### **R12.0: Log for another day**

> * Follows Logging for Another Day in \[PRODUCT\]LOGOUT\_RITUAL (B-100, decided 12/29/2026). Build it before R12.1.  
> * The time question on the log form and on Turn in gets an Another day button with the 3 days before today. The server sends the list of days and checks the day and time of every log. The app never sends a date the server didn't list.  
> * Logs on all 3 days count toward quests that were active when the activity was done. Rewards stay within that day's limits, and the streak and any Grace are worked out again, as Missed Day Entry does now.  
> * A log added to an earlier day can be changed or deleted for 2 hours after it was saved, by the server's clock. The same warnings show before anything is taken back. Logs made on the day itself keep today's correction rules.  
> * The first visit of the day asks "Nothing logged yesterday. Add something?" only when yesterday has no logs. It opens the log form with yesterday picked. The question comes before any streak news and before the daily login. Not now puts it away for the day, and a sleep check-in alone doesn't count as something logged (decided 12/29/2026). From R13.6c, an X in the corner takes the place of Not now.  
> * A day the player already ended can still be added to. Logs for yesterday earn buffs and debuffs and are changed by them, and logs for older days aren't (decided 12/29/2026).  
> * Remove the Missed Day Entry and Finish yesterday screens, their rows on the character sheet, their link in the logout log and their API routes. The shorter lines R11.6 gave those screens go with them.  
> * An Elite quest whose last day was yesterday waits until midnight, since yesterday can no longer be finished early. A quest dropped by the player gets no credit from a late log, and a quest finished by one counts as finished on the day the activity was done (decided 12/29/2026).  
> * New lines follow the Say Less rules, one short line per spot. Check the wording with Travis first.  
> * Decided during the build (12/29/2026): the morning question isn't shown when yesterday was ended with End the day. The logout log has no Another day button. An Elite quest that ended yesterday can be completed by logs for any of the 3 listed days until midnight, but not by today's. Changing or deleting a late log takes back the personal best and any streak achievement it earned, after a warning. Deleting the log that finished an Elite quest, once its time is up, ends the quest and deals new cards.  
> * Database: no migration expected. Logs already made through Missed Day Entry keep their mark and still don't count toward quests, so past quests don't change. Say so if the build finds it needs one.  
> * **Done when:** TC-DAY-001 to 005 pass, TC-FINISH-001 to 006 are retired, and nothing in the app opens the old screens.

### **R12.1: Weight training and the fitness streak**

> * Before starting: the sync must bring in the rename. The catalog sheet now calls Gym "Weight training" (done 12/29/2026), with "gym", "gym session", "gym workout" and the old names as search words. The activity's codes stay FIT\_GYM, so past logs and quests keep their history. With the new catalog, 841 of the 842 tests pass (checked 12/29/2026). The one to update is in src/lib/activities.test.ts, which expects FIT\_GYM\_H to show as "Gym".  
> * Forged Weekly\! counts days with physical activity instead of gym sessions. A day counts once its physical logs add up to at least 5 minutes, or once one activity without minutes reaches its smallest version (10 push-ups, 5 pull-ups, 15 squats or one camping trip).  
> * Physical means every Fitness and Sports activity, plus camping, gardening and paddling (decided 12/30/2026).  
> * The goal stays 3 days a week. Weeks already judged keep their result, and the current streak carries on.  
> * The streak's messages say active days instead of gym sessions.  
> * Database: no migration, but the live database needs the new seed.  
> * **Done when:** TC-STREAK-014 passes in place of TC-STREAK-012, and the live database is seeded.

### **R12.2: Your own activities**

> * When nothing in the catalog fits, the player can create an activity, following Your Own Activities in \[PRODUCT\]ACTIVITY\_CATALOG. Close matches always come first, by name and search words, then by category.  
> * The app sends only the name, the activity it's like (or the skill, for standard amounts), the changed skill and easier, same or harder. The server works out everything else and ignores any XP or amounts the app sends.  
> * The new activity works everywhere activities do: search, quick picks, the logout log, logging for another day and log corrections. It shows the icon of the activity it copies, or of the skill's type.  
> * From Level 2, the player can create a Standard quest from it for a flat 10 XP. It's never dealt as a Random card and never becomes an Elite quest.  
> * A list in Settings shows the player's activities, up to 10, where they can be renamed, changed or deleted (decided 12/30/2026). Deleting one that's in an active quest warns first, then drops the quest.  
> * A copy counts toward Forged Weekly\! when the activity it copies does. One with standard amounts counts when its skill is physical: any Fitness or Sports skill, plus Camping, Gardening and Paddling (decided 12/30/2026).  
> * Built 12/31/2026. The details set during the build are in \[PRODUCT\]ACTIVITY\_CATALOG v0.26, Your Own Activities.  
> * Database: the player's activities, and what each log was worth when it was made. A migration, no seed.  
> * **Done when:** TC-OWN-001 to 004 pass, EX-ACT-006 and 007 hold, the XpLog total still matches the character's XP, and the live database is migrated.

### **R12.3: Levels 14 and 17 (set aside)**

> * Set aside (B-090, decided 12/30/2026). Levels 14 and 17 are left open until something fits them. Skip this step: R12.4 comes after R12.2.

### **R12.4: Music and sound**

The rules are decided and every sound is made. Don't start until the repo's round-12-sounds folder is there. Its README lists each file, how to loop the backgrounds without a gap, and where each file came from. The rules are in \[ART\]AUDIO\_DIRECTION v0.5, repeated here because that doc isn't in the repo. The guild doors and hall moved to Round 13 (decided 12/30/2026).

> * The opening song starts when the player taps Begin the day on the login screen, once each game day (decided 12/30/2026). In R13.5 it moves to the tap that opens the guild doors. The song is Dawn's Edge, 46 seconds long, made by Travis with Suno on a paid plan on 12/30/2026. The file is Dawns\_Edge\_faded.mp3, which already fades to about a fifth as loud after the first 10 seconds (decided 12/31/2026), so the app plays it as it is. The repo's list notes the plan and the date.  
> * The opening song plays to its end behind whatever comes next, then stops. A clear button on the screen ends it at any time.  
> * Quiet background sound plays under the song and after it. The character sheet is outdoors: light wind with a few birds by day, and insects at night. Night is from 7:00 PM to 5:00 AM in the player's local time (decided 12/30/2026). The quest log sounds like a quiet library. It's mostly quiet, with one small sound every 10 to 12 seconds, such as a single chirp, a short cricket call or a page turning (decided 12/31/2026). The files are already balanced against each other, so they all play at full volume.  
> * Four moments have a sound effect: a finished quest, a level-up, an achievement, and a soft one when a log's bar fills. Ordinary taps have none.  
> * Browsers block sound until the player taps, so nothing plays before the first tap of a visit, and the app never shows an error for it.  
> * Settings has a switch each for music, background sound and sound effects, all on at first (decided 12/30/2026). The app pauses all sound when it's in the background.  
> * The end of the day doesn't change in this step.  
> * Built 12/31/2026. Decided during the build: End the day and the Codex sound like outdoors, and Create a quest like the library. The log, Settings and the other screens are quiet. "Stop the song" sits above the tab bar while the song plays, and stopping it lasts for that day. When several rewards come together, each sound plays as its own screen opens. A log's soft sound plays only when its attribute bar fills, and not when the log also finished a quest, brought a level-up or unlocked an achievement. Reduced motion doesn't change sound (decided 12/31/2026).  
> * Also as built: an edited log plays no sound. Closing or reloading the app, or signing out, ends the song for that day. An effect that takes over a second to load is left out. On an iPhone, the app plays along with the player's own music instead of stopping it.  
> * Database: none. Each device remembers its own switches.  
> * **Done when:** TC-SOUND-001 and 002 pass, and every audio file's source and license is listed in the repo.

## **Round 13: The Black Book**

Round 13 covers backlog items B-102 (the black book), B-101 (turning pages), B-099 (painted scenes), B-095 (the guild doors and hall), B-098 (the hall's orbs), B-093 (the day's journey), B-105 (bars that burn as they fill), B-106 (sleep is asked once) and B-107 (new sounds from recordings). The look and the rules were decided 12/30/2026, and those of B-105 to B-107 on 01/02/2027. Only how the app looks and sounds changes in this round: no XP, limit or reward does. The one exception is R13.6c, where a sleep rating becomes final. It comes after Round 12\. Run the milestones in order, each on its own branch.  
The art comes in three packs, in the repo's round-13-art folder. The first pack is for R13.1 to R13.4, the second for R13.5 to R13.7 and the third for R13.6b. Don't start a milestone until its pack is there. All three are approved and go in that one folder (the first two 12/31/2026, the third 01/02/2027). README.md covers the first pack, README-part-2.md the second and README-part-3.md the third. They list the files, colors, sizes and timings, and the screens folder has a picture of each screen. Names and numbers on the screens are samples, so where a screen and a rule disagree, the rule wins.  
Not in this round: quest chains (Level 19, Round 14), gear and cosmetics (B-031), a light mode, and the city beyond the hall (B-097).

### **R13.1: The black book**

> * The theme changes from the Guild Hall at Night to the black book. Every screen is a page of a dark book: near-black vellum, a thin gold border with vine corners, words in aged gold and warm ivory, and polished stone in the bars, one stone for each attribute. The bottom bar is dark leather with a red ribbon on the open tab.  
> * It goes through the shared theme and components, as in R11.1, so no screen names a raw color or font. Every screen, dialog and form gets it, including the ones without a drawing. Grenze and Barlow stay, and so do all icons.  
> * Quest details no longer sit on parchment. They're written on the page itself.  
> * The character sheet's tabs become three headings at the top of its page: Character, Skills and Achievements. An earned achievement carries a red wax seal. An unfinished one is a dark, unlit medallion with a muted bar.  
> * The login screen keeps its drawn scene until R13.5, and the reward screens keep theirs until R13.3. Only their frames, text and buttons change here.  
> * Text has a contrast of at least 4.5 to 1 over the page's texture, touch targets are at least 44 pixels, and nothing is cut off on a screen 320 pixels wide. Words stay real text, never part of a picture.  
> * Pictures load at the size they're shown, and the page texture is one shared file, so screens open as fast as they do now.  
> * Built 12/31/2026 (pull request \#75). Where it differs from the drawings (approved 12/31/2026): an active quest's button still says Turn in. The log screen keeps its quick picks and category lists, and the character sheet its named streaks, Codex, next unlock and totals. The border goes around the whole page, so its bottom shows where a long page ends. Lists are rows with thin gold lines, and only what waits for the player has a box. Quest cards are written on the page with a gold divider between them. Dialogs are a small dark page with a plain gold border. Uncommon is green, Rare a soft blue and Epic a soft purple, always with the name. On a computer the page keeps a phone's width.  
> * Also as built: a started achievement's numbers show only on a tap. An open skill slot says only "Open skill slot". A skill's line such as "13 / 17 mastery XP to Mastery 3" is in its opened row. Dates on achievements and recaps use short months, such as "Dec 31, 2026". The switches in Settings have no On and Off words. A resting quest slot's plus sign is dark. A quest's name in the log isn't colored by rarity, but the rarity's name beside it is.  
> * Database: no migration, no seed.  
> * **Done when:** TC-BOOK-001 passes, nothing of the old look is left outside the login and reward screens, and the app's tests pass.

### **R13.2: Three avatars**

> * Three hooded avatars replace the six: the Guard, the Scout and the Scholar. None shows a face or skin (\[PRODUCT\]CHARACTER\_CREATION v0.19). Their names and one short line show where the player picks one, and nowhere else.  
> * Every existing character picks one of the three at its next visit, once, after any moments and morning questions, like R11.3. That includes players who had the old guard or scout, because the set starts over.  
> * The look still follows the highest level reached: no gear yet from Level 1, first gear from Level 10, full gear from Level 20 and gilded from Level 30\. Switching in Settings stays free.  
> * An avatar still changes nothing but looks.  
> * Built 12/31/2026 (pull request \#76). The level-up's "A new look" row says "First gear", "Full gear" or "Gilded". "Give your character a face." is gone from the question for existing characters, because none of the three shows one. Until one is picked, the arch is empty and drawn as an outline.  
> * Database: the three new avatars replace the six, and every character's pick is emptied. A migration, no seed.  
> * **Done when:** TC-AVATAR-003 passes, EX-LVL-002 holds with three avatars, the old avatar files are gone, and the live database is migrated.

### **R13.3: Quest complete and level-up**

> * A finished quest shows the avatar on a mountain top at dusk, as a framed picture on the page. A red wax seal stamps the quest done, then the bars fill one at a time in today's order: character XP, mastery, then the attribute.  
> * A level-up fills the whole page. The clouds break open behind the avatar, the old number turns into the new one, and what it unlocks shows line by line. At Levels 10, 20 and 30, the avatar changes into its new look in the burst of light, with the tier and title. Other levels play the same scene without the change of look.  
> * The avatar is a separate picture in front of the scene, so all three avatars and all four looks use the same two paintings.  
> * Everything else follows R11.4: what shows, the order when several things happen at once, and the recap button at Levels 10 and 20\. The sound effects from R12.4 play with the seal and the burst of light. Achievements, streak news and mastery-ups keep their smaller card, in the new look.  
> * With reduced motion, both screens show their final state with nothing moving.  
> * Built 12/31/2026 (pull request \#77). The unlock rows keep their words from before, such as "Fresh cards await". "Level up\!" shows only at levels with a tier. An attribute reads "Dexterity 3", because "Level" is only the character's. The screen waits up to 1.5 seconds for its pictures. A level-up's button can't be tapped before it shows, at 3.3 seconds, so a double tap doesn't skip the scene. On a short screen the picture gets smaller first, then the list scrolls.  
> * Database: no migration, no seed.  
> * **Done when:** TC-REWARD-001 to 003 pass.

### **R13.4: Turning pages**

> * Switching between the four bottom tabs turns a heavy page that sweeps over the bottom bar in under a second. A later tab turns the page forward and an earlier one turns it back. The three headings on the character sheet don't turn a page.  
> * The page sound is the Soft vellum in the art pack: soft and deep, with no knock at the end. From R13.6b, recorded pages play over it. Phones that support it give a tiny buzz with the turn.  
> * Settings has two switches, both on at first: Turn pages and Page sound. With Turn pages off, tabs switch at once, with no sound and no buzz. With Page sound off, pages turn silently.  
> * The new screen is loaded and usable when the page lands. A tap during a turn goes to the last tab tapped, and the phone's back button works as it does now.  
> * With reduced motion on, tabs switch at once, with no sound and no buzz.  
> * Built 01/01/2027 (pull request \#78). Only taps on the bottom bar turn a page, and buttons such as Turn in open their screen at once. A tap during a turn hurries it along, and then one more page turns to the last tab tapped. A tap on the screen itself does nothing until the page lands. The two switches have their own part of Settings, "Pages", under Sound. Page sound doesn't follow the switch for sound effects, and the buzz stays when Page sound is off. This step also fixed the level-up's sound, so its big hit lands with the burst of light.  
> * Database: none. The switches stay on the device, like the sound switches from R12.4.  
> * **Done when:** TC-PAGE-001 passes.

### **R13.5: The guild doors and the morning**

> * The first visit of each game day opens on a closed pair of heavy guild doors with "Tap to enter". The tap plays a deep, heavy door sound, swings the doors open onto the streak fire and starts the opening song, which no longer waits for Begin the day. The question about yesterday still comes before the doors.  
> * The scene behind the doors is painted: the green valley with the city on its hill, and the streak fire standing alone in front. From 7:00 PM to 5:00 AM in the player's local time it's the moonlit valley. The same hours already switch the outdoor sounds in R12.4.  
> * The fire still grows at 3, 7, 30 and 100 days, with an unlit brazier when no streak is running. What the screen says and the order after it stay as in R11.5.  
> * The door sound is in the second art pack: doors-morning.mp3 here, and doors-evening.mp3, a warmer version with a hearth in it, for End the day in R13.6 (approved 12/31/2026). Both follow the sound effects switch.  
> * The doors show once each game day. With reduced motion on, they're already open after the tap.  
> * Built 01/01/2027 (pull request \#79). The tap on the doors counts as the day's visit, so closing the app before Begin the day doesn't bring them back. "Tap to enter" waits until the pictures have loaded, up to 8 seconds, and without them the tap opens the doors at once. The date stays on the login screen, above the greeting. The two cards for named streaks have no icons, as drawn. While Music is on, there's room below the valley for Stop the song, so the scene doesn't jump when the song ends. The flame beside the streak on the character sheet is still the small drawn one.  
> * Database: no migration, no seed.  
> * **Done when:** TC-DOOR-001 passes, and TC-STREAK-013 still passes.

### **R13.6: The guild hall and its orbs**

> * Finishing End the day opens the doors the other way, into the guild hall. The player can also visit it at any time from the Achievements page, without the doors.  
> * A shelf shows the character's 7 newest achievements, newest first. The newest stands on the mantel, and the rest fill the shelves above it. With none yet, the shelf is empty.  
> * Each achievement stands as a trophy for its kind, with its name under it: a cup for levels, a flame for streaks, a scroll for quests, a signpost for Two Roads, and one for each life category (shield for Fitness, tree for Health, anvil for Career, book for Education, lute for Hobbies). Decided 12/31/2026.  
> * Six glass orbs sit around the hearth, one for each attribute in its own color. Each has seven steps, set by how many of the last 14 days that attribute was trained: 0, 1, 2, 3, 4, 5 or 6, and 7 or more (\[PROGRESSION\]ATTRIBUTES v0.17). A day counts once the attribute earns any points that day, and the day being ended is one of the 14\. Vitality has no orb while it's on hold.  
> * When all six are at step 4 or higher, the hearth burns white-gold. The login fire keeps its natural color.  
> * The server works out the shelf and the steps from saved logs. The hall earns nothing and changes no points.  
> * Every orb can be read out with its attribute and how many of the last 14 days it was trained, so the color is never the only sign.  
> * Built 01/01/2027 (pull request \#80). "The day is done" stays, and its button says "Enter the guild hall". The evening doors open by themselves right after that tap. "Rest well" leads to the character sheet, and a visit from the Achievements tab has "Back to Achievements" instead. That tab's row says "The guild hall", "Your newest trophies" and "Visit", and shows even with no achievements. "New today" goes by the date the achievement was earned. The 14 days are calendar dates. On a short screen the hall scrolls, and starts a little lower so the orbs show at once. The number of days behind an orb is only read out by a screen reader, as drawn. A visit is quiet, and after End the day the outdoor sound plays on.  
> * Database: no migration, no seed.  
> * **Done when:** TC-HALL-001 and 002 pass, and EX-HALL-001 holds.

### **R13.6b: Bars that burn as they fill, and new sounds**

> * Every progress bar gets easier to read, and a bar that gained something fills behind a burning edge with its own sound (B-105, decided 01/02/2027). The third art pack has the code, the colors, the timings, the sounds and a page that plays them all.  
> * Easier to read: the filled part has a contrast of at least 3 to 1 against the empty part. Each stone gets a richer color laid over it, from the pack's list, and the empty part stays as it is. The softened bars of unfinished achievements reach 3 to 1 too. Medallions, names and icons keep their colors, and the number on the character's own bar stays easy to read.  
> * The fill: what was gained grows in 1 second, in place of 0.75, behind a white-hot edge that throws sparks. It ends in a short burst. What was just added keeps its cream light.  
> * An ordinary log fills the bar on its card. A finished quest fills its bars in today's order, 0.95 seconds apart, and the lines under them wait for the last one. Its button works from the start, as now.  
> * The character sheet fills too: the next time the player sees it after earning something, the XP bar and the attribute bars that gained fill once, all together, with one sound. The mastery bars do the same when Skills is opened. This waits until moments, questions and a page turn are over. A bar that gained a level fills from empty, and one that went down just shows its new value.  
> * The sound: a fire roar that builds as the bar fills and ends on a deep thud as it lands. A finished quest's bars use bar-fill-1, 2 and 3 in order, and everything else uses bar-fill-1. They replace today's bar-fill.mp3, follow the switch for sound effects and keep the rule for logs: only when the bar fills and nothing bigger came with it.  
> * Today each effect fades out the one before it. The bars' sounds need a place of their own in the sound player, so the sound of the finished quest rings on under them.  
> * Four more sounds change (B-107, approved 01/02/2027). They're made from recordings Travis chose, and they're in the third art pack. When each one plays doesn't change.  
> * The finished quest: a short, bright chime over the seal's own thud, in place of today's chord. It replaces quest-complete.mp3 under the same name.  
> * The level-up: today's swell leads into one deep, ringing hit that lands with the burst of light. It replaces level-up.mp3 under the same name.  
> * The page turn: three recorded pages over today's deep page, which is quieter now. They play in order, page-turn-1, 2 and 3, so two turns in a row never sound the same. The switch for Page sound covers all three.  
> * Outdoors by day: a faint wind under today's birds. It replaces outdoors-day.mp3 under the same name, with the same loop. The night and the library don't change.  
> * With reduced motion, bars show their final value with nothing moving, and the sound plays once.  
> * Database: none. Each device remembers the values it last showed, and a device with nothing remembered shows the bars without filling them.  
> * **Done when:** TC-BAR-001 and 002 pass, TC-REWARD-001 to 003, TC-SOUND-002, TC-PAGE-001 and TC-BOOK-001 still pass, the files that were replaced are gone, and every recording is listed in the repo with its source and license.

### **R13.6c: Sleep is asked once**

> * The "How did you sleep last night?" card leaves the character sheet (B-106, decided 01/02/2027). The morning question stays as it is: from Level 2, on the first visit from 3:00 AM on, in the same order as now.  
> * The first rating is final. The server refuses a different rating for that day, and any rating after the question was closed. The same rating sent twice still pays once.  
> * An X in the top right corner takes the place of the Not now button. It puts the question away for the rest of the day: no Well Rested buff, and a miss for the Well Rested\! streak. Closing the app without answering isn't an answer, so the next visit that day asks again.  
> * The Well Rested buff and the Well Rested\! streak stay on the character sheet. After the X, the streak's row says "Tonight is another chance.", the same as after a Rough night.  
> * The morning question about yesterday gets the same X in place of Not now, and closing it does what Not now did. The X is thin and gold, like the headings, with at least 44 pixels to tap. A screen reader says "Skip", and Escape still closes both questions. Its drawing is in the third art pack.  
> * Line 44 of the approved lines (R11.6) and the part of line 45 about changing the rating are no longer used.  
> * What a rating gives doesn't change, and neither do past check-ins.  
> * Database: no migration, no seed.  
> * **Done when:** TC-SLEEP-001 to 003 and TC-DAY-004 pass, and EX-STREAK-003, EX-STREAK-004 and EX-BUFF-005 hold.

### **R13.7: The day's journey**

> * At End the day, after "What else did you do today?", one orb of dark glass glides across a painted valley from dawn to a starry night, following The day's journey in \[PRODUCT\]LOGOUT\_RITUAL v0.22. Each activity waits on the path as a small light at the time it was done, and pours its attribute's color into the orb, brighter for a bigger gain. Finished quests, level-ups and achievements are big bursts.  
> * Activities done after midnight, in the late-night window, wait at the end of the path, under the stars.  
> * It takes about 10 seconds, and a tap skips it. A busy day moves faster, not longer. Then the guild doors open, the orb flies into the hall and splits into the six orbs, and the ones trained that day brighten.  
> * A day with nothing logged skips the journey and goes straight to the hall. So does reduced motion.  
> * When the day ended by itself, the journey plays once at the next visit, after the question about yesterday and before the morning's doors.  
> * The player can watch the last journey again from the hall until the next day ends, with "See your day again" under "Welcome home" (decided 12/31/2026).  
> * A finished quest, a level-up and an achievement each have a burst of their own, in the second art pack. When several come from one activity, they play together on one card (approved 12/31/2026).  
> * It earns nothing. The server sends the day's activities with their times and gains, and the app only draws them.  
> * Database: the last day whose journey was shown, so one from an automatic logout plays once. A migration, unless something already saved can tell, and no seed.  
> * **Done when:** TC-JOURNEY-001 and 002 pass, EX-HALL-001 still holds, and the live database is migrated if there was a migration.

## **API Routes**

All routes check the session and validate input with Zod. Every route that changes something returns the updated state plus a list of events (XP\_GAINED, LEVEL\_UP, NEW\_SKILL, SKILL\_LEVEL\_UP, QUEST\_COMPLETED, ACHIEVEMENT\_UNLOCKED, NEW\_OFFER), so the UI knows which moments to show. QUEST\_COMPLETED includes the activity name, and LEVEL\_UP lists the slots it opens. The limit of 20 completed quests is a display limit, not a game rule. Round 2 adds STREAK\_DAY\_MARKED, STREAK\_GRACE\_EARNED, STREAK\_GRACE\_USED and STREAK\_BROKEN. Round 3 sends ACHIEVEMENT\_UNLOCKED for every achievement, Challenge Accepted included, and ACHIEVEMENTS\_BACKFILLED for the one-time backfill.

| Route | Does |
| :---- | :---- |
| POST /api/character | Create the character (M3) |
| GET /api/character | Character sheet, slots, today's game date, pending new-day choice, the 20 most recent completed quests, the main streak (R2) and the achievements board (R3) |
| PATCH /api/character/settings | Time zone and sleep schedule (M6) |
| GET /api/skills | Skill list for the starter-skill picks in character creation (M3) |
| GET /api/activities | Catalog for the log screen and the skill search (built in M3) |
| GET /api/logs/today | Today's logs |
| POST /api/logs | Log an activity |
| PATCH /api/logs/\[id\] | Correct a log's amount |
| DELETE /api/logs/\[id\] | Delete a log |
| GET /api/quests | Slots, offers, active quests and the 20 most recent completed quests |
| POST /api/offers/\[id\]/reroll | Reroll one card (body: position) |
| POST /api/offers/\[id\]/pick | Pick one card (body: position) |
| POST /api/quests/new-day | Keep or swap each unfinished quest (M6; retired 12/14/2026, replaced by stale quests in the quest round) |
| POST /api/skill-slots | Fill an empty skill slot, at any time (built in M3) |
| POST /api/day/end | End the day: takes only the late-night yes or no, returns the close (R4.3) |
| GET /api/missed-days | Days that can be filled in with Missed Day Entry (R4.4) |
| POST /api/missed-days | Fill in one listed day's activities together (R4.4) |
| PATCH /api/character/intake | Change or delete intake answers; null deletes an optional one (R5.1) |

## **Open Decisions**

> * Hosting for M8: Vercel with Neon or Supabase are the usual choices.

## **Change Log**

> * 12/01/2026: v0.1 created. Milestones M0 to M8, API routes and done checks.  
> * 12/01/2026: v0.2. The first database migration moved from M1 to M0, because Google sign-in needs its database tables.  
> * 12/02/2026: v0.3. Added GET /api/skills to the route table.  
> * 12/03/2026: v0.4. Updated from the build: M2 tests are TC-QUEST-014 to 017; GET /api/activities and POST /api/skill-slots were built in M3; completed quests and richer events added to the route notes.  
> * 12/04/2026: v0.5. Added Round 2 (R2.1 to R2.5): shared theme, Turn in button, the main streak with Ilyra's Grace, and the final mentor lines with the Hobbies mentor. Streak events added to the route notes.  
> * 12/04/2026: v0.6. R2.5 is ready to build: the Hobbies mentor is Bard Wren and the MentorLines tab holds the final lines.  
> * 12/05/2026: v0.7. Added Round 1 (R1.1 to R1.5): character level never goes down (XP owed), mastery naming, quick picks and quest card rules, waiting settings changes, and CLAUDE.md and PROGRESS.md updates.  
> * 12/07/2026: v0.8. Added Round 3 (R3.1 to R3.4), as built: the achievement catalog, the rules library, unlocking with the backfill, and the Achievements tab. Achievement events added to the route notes.  
> * 12/09/2026: v0.9. Added Round 4 (R4.1 to R4.4): midnight days with the late-night window, End the day, and Missed Day Entry.  
> * 12/12/2026: v0.10. R4.3, as built: End the day opens with a day recap (quests completed and moved forward, every activity logged, XP and achievements earned) before the logout log. Round 4 now follows LOGOUT\_RITUAL v0.6 and DAYS\_AND\_TIME\_ZONES v0.5.  
> * 12/12/2026: v0.11. Added Round 5 (R5.1 to R5.4): the character creation intake, attributes (six while Vitality is on hold), and load pools with diminishing returns and the room check.  
> * 12/14/2026: v0.12. R5.4 follows the 12/13/2026 decisions: log XP stays a flat amount per log, and an offer can have fewer cards once the Recovery activities run out. M5 notes one offer at a time. API Routes adds the routes built in R4.3, R4.4 and R5.1. R5.4: a log's XP is set when it's logged and later logs never change it (decided 12/14/2026).  
> * 12/14/2026: v0.13. M6: the daily new-day choice is retired. Stale quests (B-060, QUEST\_SYSTEM v0.7) take its place and will be built in the quest round (decided 12/14/2026).  
> * 12/15/2026: v0.14. M1 notes that the catalog has grown to 402 activities and 39 skills, with a safety\_note column (B-061, B-062); the quest round seeds them.  
> * 12/15/2026: v0.15. M1 note updated: 405 activities with new names (B-056) and hand-set versions\_differ\_by (B-063); the quest round seeds them.  
> * 12/15/2026: v0.16. M1 note: water in cups, with past liter logs converted at 4.2 cups per liter, and Water on waking retired (B-057).  
> * 12/24/2026: v0.17. M1 note: 408 activities, with Physical therapy and the random\_pool column (B-070, B-075); the quest round seeds them.  
> * 12/24/2026: v0.18. M1 note: the skill count is corrected to 41\.  
> * 12/24/2026: v0.19. Added the quest round (Q1 to Q8), between Round 5 and Round 6\. Sealing Heavy physical cards for the exercise limitation moves there from Round 7 (decided 12/24/2026).  
> * 12/24/2026: v0.20. Added Q2b, between Q2 and Q3: for activities whose versions add up, the amount picks the version (B-076, decided 12/24/2026).  
> * 12/24/2026: v0.21. Q2b also makes sure doing more never counts for less load, and says quest cards keep their version whatever the target (decided 12/24/2026).  
> * 12/24/2026: v0.22. Q4 and Q5 follow three decisions: the fresh quests question is only for cards from an earlier day, an activity can be in only one active quest at a time, and a raised target stops at the activity's maximum per log. Q4 starts by updating the Q3 rules library to match (decided 12/24/2026).  
> * 12/24/2026: v0.23. Q7 starts with two changes to what Q5 built: a new mentor line when a card changes category, and cards from an attribute or a skill that stay from day to day (decided 12/24/2026).  
> * 12/24/2026: v0.24. The two changes to what Q5 built move from the start of Q7 to the start of Q8, because Q7 was built before they reached the repo.  
> * 12/24/2026: v0.25. Added Round 6 (R6.1 to R6.5): two card changes left from the quest round, buffs and debuffs, the sleep check-in, and the named streaks. The card changes move from Q8 to R6.1, because Q8 was built before they reached the repo (decided 12/24/2026).  
> * 12/25/2026: v0.26. The food trim (B-082) joins Round 6: R6.3 starts by updating the tests to the trimmed catalog, and its seed brings the trim to the live database.  
> * 12/25/2026: v0.27. Added Round 7 (R7.1 to R7.4): the Elite and upgrade rules library, Elite quests in the app, choosing Elite quests with the 4th card, and upgrades with rarity (decided 12/25/2026).  
> * 12/25/2026: v0.28. Added R7.1b, between R7.1 and R7.2: every log has the time it was done, and buffs and quest progress go by it (B-083, decided 12/25/2026).  
> * 12/26/2026: v0.29. Added R7.3b, between R7.3 and R7.4: one entry per activity with no version tags, a modified card's target picks its version, and logs remember the last amount (B-084 and B-085, decided 12/26/2026).  
> * 12/26/2026: v0.30. R7.4: an upgrade offer is answered as part of accepting the quest, before it starts, and a related activity can also be its own quest (decided 12/26/2026).  
> * 12/27/2026: v0.31. Round 8 is on hold (decided 12/27/2026). R7.3b is built after R7.4, so it also covers the upgrade screens.  
> * 12/27/2026: v0.32. Notifications wait for the mobile app and aren't in Round 9 (decided 12/27/2026).  
> * 12/27/2026: v0.33. Added R7.5: Boxing in the catalog (B-087, decided 12/27/2026).  
> * 12/27/2026: v0.34. Added Round 9: R9.1 (rules and records) and R9.2 (finish yesterday in the app) (decided 12/27/2026).  
> * 12/28/2026: v0.35. Added Round 10: R10.1 (skill swaps), R10.2 (titles and recaps), R10.3 (daily focus), R10.4 (skill upkeep) and R10.5 (Codex). Avatars move to Round 11 (decided 12/28/2026).  
> * 12/28/2026: v0.36. R10.5: the Codex opens from Level 5 to 12, its entries are approved, and Elite quests get an introduction in the quest log (decided 12/28/2026).  
> * 12/28/2026: v0.37. Added Round 11: R11.1 (design system), R11.2 (icons and log cards), R11.3 (avatars), R11.4 (reward screens) and R11.5 (daily login) (decided 12/28/2026).  
> * 12/28/2026: v0.38. R11.5: with no streak running, the login screen shows an unlit brazier (decided 12/28/2026).  
> * 12/28/2026: v0.39. The Round 11 art is in the repo's round-11-art folder.  
> * 12/28/2026: v0.40. Added Round 12: R12.1 (weight training and the fitness streak), R12.2 (your own activities) and R12.3 (Levels 14 and 17). R12.4 (music and sound) isn't designed yet (decided 12/28/2026).  
> * 12/28/2026: v0.41. R12.4's rules: the guild doors, the opening song, background sound and four sound effects. It waits for its art and audio files (decided 12/28/2026).  
> * 12/28/2026: v0.42. Added R11.6 (say less): shorter text on every screen, once Travis approves the list of lines (B-096, decided 12/28/2026).  
> * 12/29/2026: v0.43. R11.6 is ready to build: the 116 approved lines are in the spec, "first time" is per device, and the connection error keeps its full wording (B-096, decided 12/29/2026). Added R12.0, the first step of Round 12: log for any of the last 3 days from the log form (B-100, decided 12/29/2026).  
> * 12/29/2026: v0.44. R11.6 is built, with details from the build. The open rules of R12.0 are decided: the morning's order, days already ended, buffs, and Elite quests (B-100, decided 12/29/2026).  
> * 12/29/2026: v0.45. The last open rules of R12.0 are decided, so nothing in it is a proposal (B-100, decided 12/29/2026).  
> * 12/29/2026: v0.46. R12.0 is built, with the rules decided during the build (B-100). For R12.1, Gym is renamed Weight training in the catalog sheet, and the one test that needs updating is named (B-089).  
> * 12/30/2026: v0.47. The hobbies that count toward the fitness streak are decided, so R12.1 has no open rules (B-089, decided 12/30/2026).  
> * 12/30/2026: v0.48. R12.1 is built. The last rules of R12.2 are decided, so nothing in it is a proposal (B-088, decided 12/30/2026).  
> * 12/30/2026: v0.49. R12.3 is set aside, because Levels 14 and 17 are left open. R12.4 comes after R12.2 (B-090, decided 12/30/2026).  
> * 12/30/2026: v0.50. Added Round 13, the black book: R13.1 (the look), R13.2 (three avatars), R13.3 (quest complete and level-up), R13.4 (turning pages), R13.5 (the guild doors), R13.6 (the hall and its orbs) and R13.7 (the day's journey). R12.4 is music and sound only, and quest chains move to Round 14 (decided 12/30/2026).  
> * 12/30/2026: v0.51. R12.4: the opening song is Dawn's Edge, and all three sound switches are on at first, so nothing in Rounds 12 and 13 is a proposal (B-091, decided 12/30/2026).  
> * 12/31/2026: v0.52. R12.4: all the sounds are made and approved, in the round-12-sounds folder. The song fades to about a fifth as loud, and the backgrounds are mostly quiet (B-091, decided 12/31/2026).  
> * 12/31/2026: v0.53. R12.2 is built, with the details set during the build in ACTIVITY\_CATALOG v0.26 (B-088).  
> * 12/31/2026: v0.54. The second Round 13 art pack is approved, so R13.5 to R13.7 have all their art and the door sounds. Added the trophies for each kind of achievement, where to watch the journey again, and the three bursts (B-093, B-095, B-098 and B-099, decided 12/31/2026).  
> * 12/31/2026: v0.55. R12.4 is built, with the rules decided during the build, which finishes Round 12 (B-091, decided 12/31/2026).  
> * 01/02/2027: v0.56. Added R13.6b, bars that burn as they fill (B-105), and R13.6c, sleep is asked once (B-106), both before R13.7 (decided 01/02/2027). R13.1 to R13.6 are built, with the details set during the build.  
> * 01/02/2027: v0.57. R13.6b also brings new sounds for a finished quest, a level-up, the page turn and outdoors by day (B-107). In R13.6c, an X takes the place of Not now on the sleep question and the question about yesterday (B-106, decided 01/02/2027).