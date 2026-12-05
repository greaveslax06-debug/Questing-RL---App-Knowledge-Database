<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1j-mBrE0fPP-WEIX304PCz6DW-F2pNJFL-PFsQwKFxf4/edit | Exported 2026-12-05 -->

# **Implementation Spec: Vertical Slice**

Version: 0.6  
Status: Draft  
Last Updated: 12/04/2026  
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
> * **Done when:** npx prisma db seed runs cleanly, and the database has 375 activities, 25 mentor lines and 1 achievement.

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

> * Quest area shows each slot: an open offer (3 cards with reroll buttons) or an active quest with a progress bar.  
> * Reroll and pick, saved on the server.  
> * Every log updates progress on matching active quests. When a quest's target is reached, the same transaction grants the quest XP, grants Challenge Accepted on the first completion, locks the logs that counted, and deals a new offer.  
> * New quest slots appear at Levels 3, 6 and 9; new skill slots at Levels 4 and 8, where the player picks a skill.  
> * **Done when:** TC-QUEST tests for offers, rerolls, picking, progress and completion pass, and the first completed quest reaches Level 2\.

### **M6: Game days and the new-day choice**

> * On the first request of a new game day, the app shows keep or swap for each unfinished quest. Swap drops progress and deals a new offer.  
> * Settings: change time zone and sleep schedule, applied at the next day change, once per day.  
> * **Done when:** TC-QUEST-008, TC-STREAK-007 and TC-STREAK-010 pass.

### **M7: Feedback and polish**

> * Moments for quest complete, level up, new skill and achievement unlocked, driven by the events each API call returns.  
> * RPG styling, readable on a phone-sized screen.  
> * **Done when:** you can play through every item in "Done When" in \[PRODUCT\]VERTICAL\_SLICE\_SCOPE.

### **M8: Deploy (optional for the slice)**

> * Deploy to Vercel with a hosted PostgreSQL database, so you can use it on your phone day to day.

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
> * Not in this round: the streak-at-risk warning (TC-STREAK-004, with notifications in R9), named streaks, and the streak achievements (R3).  
> * **Done when:** TC-STREAK-001, 002, 003, 005 and 006 pass against the running app (dates faked in the database as in M6), a second request on the same day judges nothing, and after deploy the live character's streak matches its logged days since 12/02.

### **R2.5: Final mentor lines and the Hobbies mentor**

> * Ready (decided 12/04/2026): the Hobbies mentor is Bard Wren (\[PROGRESSION\]LIFE\_CATEGORIES), and the MentorLines tab holds 10 FINAL lines for each of the five mentors. Ten retired lines stay on the tab as PLACEHOLDER.  
> * Export the tab to prisma/data/mentor\_lines.csv and seed it. New cards are dealt only from FINAL lines. Old placeholder lines stay in the database, because cards already dealt point at them.  
> * Hobbies cards show the new mentor's name instead of Narrator.  
> * **Done when:** new cards use only FINAL lines, a new Hobbies card shows the new mentor, older cards still show their lines, and the live database is seeded.

## **API Routes**

All routes check the session and validate input with Zod. Every route that changes something returns the updated state plus a list of events (XP\_GAINED, LEVEL\_UP, NEW\_SKILL, SKILL\_LEVEL\_UP, QUEST\_COMPLETED, ACHIEVEMENT\_UNLOCKED, NEW\_OFFER), so the UI knows which moments to show. QUEST\_COMPLETED includes the activity name, and LEVEL\_UP lists the slots it opens. The limit of 20 completed quests is a display limit, not a game rule. Round 2 adds STREAK\_DAY\_MARKED, STREAK\_GRACE\_EARNED, STREAK\_GRACE\_USED and STREAK\_BROKEN.

| Route | Does |
| :---- | :---- |
| POST /api/character | Create the character (M3) |
| GET /api/character | Character sheet, slots, today's game date, pending new-day choice, the 20 most recent completed quests and the main streak (R2) |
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
| POST /api/quests/new-day | Keep or swap each unfinished quest |
| POST /api/skill-slots | Fill an empty skill slot, at any time (built in M3) |

## **Open Decisions**

> * Hosting for M8: Vercel with Neon or Supabase are the usual choices.

## **Change Log**

> * 12/01/2026: v0.1 created. Milestones M0 to M8, API routes and done checks.  
> * 12/01/2026: v0.2. The first database migration moved from M1 to M0, because Google sign-in needs its database tables.  
> * 12/02/2026: v0.3. Added GET /api/skills to the route table.  
> * 12/03/2026: v0.4. Updated from the build: M2 tests are TC-QUEST-014 to 017; GET /api/activities and POST /api/skill-slots were built in M3; completed quests and richer events added to the route notes.  
> * 12/04/2026: v0.5. Added Round 2 (R2.1 to R2.5): shared theme, Turn in button, the main streak with Ilyra's Grace, and the final mentor lines with the Hobbies mentor. Streak events added to the route notes.  
> * 12/04/2026: v0.6. R2.5 is ready to build: the Hobbies mentor is Bard Wren and the MentorLines tab holds the final lines.