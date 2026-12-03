<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1j-mBrE0fPP-WEIX304PCz6DW-F2pNJFL-PFsQwKFxf4/edit | Exported 2026-12-03 -->

# **Implementation Spec: Vertical Slice**

Version: 0.4  
Status: Draft  
Last Updated: 12/01/2026  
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

## **API Routes**

All routes check the session and validate input with Zod. Every route that changes something returns the updated state plus a list of events (XP\_GAINED, LEVEL\_UP, NEW\_SKILL, SKILL\_LEVEL\_UP, QUEST\_COMPLETED, ACHIEVEMENT\_UNLOCKED, NEW\_OFFER), so the UI knows which moments to show. QUEST\_COMPLETED includes the activity name, and LEVEL\_UP lists the slots it opens. The limit of 20 completed quests is a display limit, not a game rule.

| Route | Does |
| :---- | :---- |
| POST /api/character | Create the character (M3) |
| GET /api/character | Character sheet, slots, today's game date, pending new-day choice and the 20 most recent completed quests |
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