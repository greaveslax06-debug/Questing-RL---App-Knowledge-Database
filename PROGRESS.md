# Progress

Where the build stands. Claude Code updates this file at the end of every milestone (and whenever a session stops partway), so a new session can answer "what's my next step?".

## Current status

- **Next step:** Milestone M2, game rules library (`docs/IMPLEMENTATION_SPEC.md`).
- **Last updated:** 2026-12-02

## Milestones

| Milestone | Status | Notes |
|---|---|---|
| M0: Project setup | Done | Next.js 16, Prisma 6 (pinned), Auth.js Google sign-in working against Supabase. First migration (`init`) ran here. |
| M1: Database and seed data | Done | `npx prisma db seed` loads 40 skills, 375 activities, 25 mentor lines, 1 achievement; safe to re-run. Added `Activity.specialization` (migration `activity_specialization`). |
| M2: Game rules library | Not started | |
| M3: Character creation | Not started | |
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

## Session log

Newest first. One or two lines per session: what was done, and anything left half-finished.

- 2026-12-02: M1 done on branch `m1-seed-data` (built on top of `m0-project-setup`, whose pull request isn't merged yet). Seed script, CSV parsing with 23 unit tests, Activity.specialization migration.

- 2026-12-01: M0 done. App scaffolded, Supabase database connected, Google OAuth client set up, sign-in and sign-out verified. Branch `m0-project-setup` pushed; pull request into `main` to be opened on GitHub.

- 2026-12-01: Repo set up with CLAUDE.md, design docs, schema and catalog data. Ready to start M0.
