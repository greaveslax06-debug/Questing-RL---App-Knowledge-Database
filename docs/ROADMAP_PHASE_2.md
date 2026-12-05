<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1cfawfU07fwgdP5l1XTx7hPbgN6nJ6b7tu11fRkU-Eu8/edit | Exported 2026-12-05 -->

# **MVP Phase 2 Roadmap**

Version: 0.3  
Status: Draft  
Last Updated: 12/04/2026  
Owner: Travis  
Related: \[ROADMAP\]BACKLOG, \[PRODUCT\]VERTICAL\_SLICE\_SCOPE, \[TECH\_DOCUMENTATION\]IMPLEMENTATION\_SPEC, PROGRESS.md in the repo

## **Purpose**

The vertical slice is done and live. Phase 2 grows it into the full MVP, one round at a time. This document sets the order of the rounds and how work moves through them. The full list of ideas, with status, lives in \[ROADMAP\]BACKLOG.

## **How Work Flows**

> * **Capture:** every idea goes into \[ROADMAP\]BACKLOG when it comes up, with a line on why. Deciding comes later.  
> * **Sort:** each idea gets a kind (Fix, Small win, Look and feel, New system), a size (S, M, L) and a round.  
> * **Decide, then build:** anything that changes how the game works (rules, XP, quests) is decided in the design chat and written into the Drive docs first. Anything that only changes how the app looks or feels can go straight to Claude Code, which notes it in PROGRESS.md.  
> * **Rounds:** each round is one bigger item plus a few small wins. Claude Code builds it on a branch, it's checked locally, then merged and live.  
> * **Live data:** the app holds real characters now. Database changes are tested locally first, then applied to the live database (npm run db:live:migrate).

## **Rounds**

The order follows what each system depends on. Small wins can slot into any round.

| Round | Focus | Why here |
| :---- | :---- | :---- |
| R1 | Build the decisions made after the slice: character level never drops (XP owed), mastery naming, quick picks, card and offer rules, pending settings | Already decided; settles the core before anything is added |
| R2 | Main streak and Ilyra's Grace, plus small wins: Turn in button, final mentor lines, Hobbies mentor, and a shared theme (design tokens and reusable components) | Streaks are the round's bigger item, and many later systems use them. Quick improvements to daily use; the shared theme makes the later restyle mostly a theme swap |
| R3 | More achievements, including the streak and level achievements | Small and motivating; the streak achievements need the main streak from R2 |
| R4 | Logout ritual, finishing yesterday's logout, Missed Day Entry | Completes the daily loop; streaks use filled-in days |
| R5 | Character creation intake, attributes, load pools, diminishing returns | Attributes and load pools underpin buffs, Elite quests and adaptive questing |
| R6 | Buffs and debuffs, sleep system | Builds on attributes; opens the Level 2 unlock |
| R7 | Elite quests, upgrades and rarity, 4th card, second reroll, XP pacing check | Bigger quests need load pools; pacing is best tuned once all XP sources exist |
| R8 | Adaptive questing and hide similar quests | Needs interests (R5) and enough logging history |
| R9 | Notifications and automatic logout | Needs streaks, sleep and the logout ritual in place |
| R10 | Remaining level unlocks, skill swaps, identity titles, avatars | Fills in the level journey once the systems behind it exist |
| R11 | Design system and restyle | Done once every screen exists, before anyone else starts using the app |

After R11, the MVP in \[PRODUCT\]MVP\_FUNCTIONAL\_REQUIREMENTS should be complete. Post-MVP items (skill decay, sleep import, AI flavor text, currency, milestone quests, readiness, mixed sessions, player customization, a mobile app) stay in the backlog until then.

## **Before Each Round**

> * Pick the round's items in the backlog and mark them Decided once their docs are updated.  
> * Settle any open decisions those items depend on, in the design chat.  
> * Add the round to \[TECH\_DOCUMENTATION\]IMPLEMENTATION\_SPEC as milestones, the same way M0 to M8 were written, so Claude Code has a build order and done checks.

## **Open Decisions**

> * Notifications: web push from the web app, or wait for a mobile app?  
> * Restyle timing: decided 12/04/2026. The restyle moved to the last round, so it's planned around the whole app; the shared theme in R2 keeps it cheap.

## **Change Log**

> * 12/03/2026: v0.1 created. Eleven rounds from the slice to the full MVP, with the work flow and the backlog.  
> * 12/04/2026: v0.2. Features before looks: the design system and restyle moved to R11. R2 is now small wins plus a shared theme, and the other rounds each moved up one.  
> * 12/04/2026: v0.3. The main streak and Ilyra's Grace moved from R3 to R2, so R2 has a bigger item along with its small wins. R3 is now more achievements, including the streak ones.