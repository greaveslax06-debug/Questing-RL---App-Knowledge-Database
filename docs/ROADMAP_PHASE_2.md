<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1cfawfU07fwgdP5l1XTx7hPbgN6nJ6b7tu11fRkU-Eu8/edit | Exported 2026-12-30 -->

# **MVP Phase 2 Roadmap**

Version: 0.21  
Status: Draft  
Last Updated: 12/30/2026  
Owner: Travis  
Related: \[ROADMAP\]BACKLOG, \[PRODUCT\]VERTICAL\_SLICE\_SCOPE, \[TECH\_DOCUMENTATION\]IMPLEMENTATION\_SPEC, PROGRESS.md in the repo

## **Purpose**

The vertical slice is done and live. Phase 2 grows it into the full MVP, one round at a time. This document sets the order of the rounds and how work moves through them. The full list of ideas, with status, lives in \[ROADMAP\]BACKLOG.

## **How Work Flows**

> * **Capture:** every idea goes into \[ROADMAP\]BACKLOG when it comes up, with a line on why. Deciding comes later. Small things noticed while using the app go on its Polish notes tab, with a route (see Route).  
> * **Sort:** each idea gets a kind (Fix, Small win, Look and feel, New system), a size (S, M, L) and a round.  
> * **Decide, then build:** anything that changes how the game works (rules, XP, quests) is decided in the design chat and written into the Drive docs first. Anything that only changes how the app looks or feels can go straight to Claude Code, which notes it in PROGRESS.md. If a doc already describes the screen, that doc is updated first.  
> * **Route:** every note is sorted with one question. If two players did the same things in real life and made the same taps, could the change give them a different result (XP, level, mastery, streak, quests, achievements, cards dealt, or what they're allowed to do)? No: look and feel. Yes, and only a number moves: tuning. Yes, and behavior changes: a rule. When in doubt, it's a rule. Bugs (the app doesn't do what the docs say) go straight to Claude Code; tuning and rules move to the Backlog tab and follow Decide, then build. Most new features are a rule plus a screen: the rule is decided first, and the screen's look is built with it. The key is on the Polish notes tab.  
> * **Polish passes:** between milestones, after a merge and before the next milestone's branch, Claude Code builds the open look-and-feel notes on one branch, about once a week with the doc sync.  
> * **Focus rounds:** to refine one system until it feels right, use the app for about a week and tag the notes with that system, hold one design session on them, build the one or two changes that matter most, and use it again. A focus round can sit between feature rounds.  
> * **Rounds:** each round is one bigger item plus a few small wins. Claude Code builds it on a branch, it's checked locally, then merged and live.  
> * **Live data:** the app holds real characters now. Database changes are tested locally first, then applied to the live database (npm run db:live:migrate).

## **Rounds**

The order follows what each system depends on. Small wins can slot into any round.

| Round | Focus | Why here |
| :---- | :---- | :---- |
| R1 | Build the decisions made after the slice: character level never drops (XP owed), mastery naming, quick picks, card and offer rules, pending settings | Already decided; settles the core before anything is added |
| R2 | Main streak and Ilyra's Grace, plus small wins: Turn in button, final mentor lines, Hobbies mentor, and a shared theme (design tokens and reusable components) | Streaks are the round's bigger item, and many later systems use them. Quick improvements to daily use; the shared theme makes the later restyle mostly a theme swap |
| R3 | More achievements, including the streak and level achievements | Small and motivating; the streak achievements need the main streak from R2 |
| R4 | Midnight days with a late-night window, the logout ritual (End the day), Missed Day Entry | Completes the daily loop; streaks use filled-in days, and the logout ritual needs to know when a day ends |
| R5 | Character creation intake, attributes, load pools, diminishing returns | Attributes and load pools underpin buffs, Elite quests and adaptive questing |
| Quest round | Modifying quests (Level 2), fresh quests each day, quests from an attribute or skill, daily rerolls, dropping quests, stale quests, log edits, the new catalog and hidden mastery | This is the core gameplay loop, so it has to work before more features are added |
| R6 | Buffs and debuffs, sleep system, and the first named streaks (Well Rested\! and Forged Weekly\!) | Builds on attributes; opens the Level 2 unlock |
| R7 | Elite quests, upgrades and rarity, 4th card, XP pacing check, a time on every log, and simpler activities (one entry each, no version tags) | Bigger quests need load pools; pacing is best tuned once all XP sources exist |
| R8 | On hold, maybe later: adaptive questing (interest scores) and hide similar quests. R9 comes next | Players now choose their own quests (Modify, quests from a skill or an attribute, rerolls), so the app may not need to guess what they like (decided 12/27/2026) |
| R9 | Automatic logout and finishing yesterday's logout | Needs streaks, sleep and the logout ritual in place. Notifications wait for the mobile app (decided 12/27/2026) |
| R10 | The level journey: skill swaps and suggestions, identity titles and recaps, the daily focus, skill upkeep and Kren's Codex | Fills in the level journey once the systems behind it exist |
| R11 | Design system, restyle, avatars, icons for attributes and activities, log cards that show gains, reward screens, the daily login with streaks up front, and shorter text everywhere (B-096) | Done once every screen exists, before anyone else starts using the app |
| R12 | Log for another day (B-100), create your own activity (B-088), the fitness streak and weight training (B-089), and music and sound (B-091) | New ideas from real play. After the restyle, and not needed for the MVP |
| R13 | The black book: a darker, more grown-up look on every screen (B-102), three hooded avatars, turning pages (B-101), the guild doors and hall (B-095) in painted scenes (B-099), the hall's orbs (B-098) and the day's journey (B-093) | It changes every screen, so it comes before quest chains, which are then designed only once |
| R14 | Quest chains, the Level 19 unlock: linked quests that build to a bigger goal (B-094) | Big enough for a round of its own. Not designed yet |

After R11, the MVP in \[PRODUCT\]MVP\_FUNCTIONAL\_REQUIREMENTS should be complete. Round 8 isn't part of it. Post-MVP items (adaptive questing, sleep import, AI flavor text, currency, milestone quests, readiness, mixed sessions, player customization, daily effort orbs, a mobile app with notifications) stay in the backlog until then.

## **Before Each Round**

> * Pick the round's items in the backlog and mark them Decided once their docs are updated.  
> * Settle any open decisions those items depend on, in the design chat.  
> * Add the round to \[TECH\_DOCUMENTATION\]IMPLEMENTATION\_SPEC as milestones, the same way M0 to M8 were written, so Claude Code has a build order and done checks.

## **Open Decisions**

> * Notifications: decided 12/27/2026. They wait for a mobile app.  
> * Restyle timing: decided 12/04/2026. The restyle moved to the last round, so it's planned around the whole app; the shared theme in R2 keeps it cheap.

## **Change Log**

> * 12/03/2026: v0.1 created. Eleven rounds from the slice to the full MVP, with the work flow and the backlog.  
> * 12/04/2026: v0.2. Features before looks: the design system and restyle moved to R11. R2 is now small wins plus a shared theme, and the other rounds each moved up one.  
> * 12/04/2026: v0.3. The main streak and Ilyra's Grace moved from R3 to R2, so R2 has a bigger item along with its small wins. R3 is now more achievements, including the streak ones.  
> * 12/07/2026: v0.4. How Work Flows: one question to route every note, small things noticed in the app go on the Polish notes tab, polish passes between milestones, and focus rounds for refining one system. R4 now starts with midnight days and a late-night window (decided 12/07/2026). Finishing yesterday's logout moved from R4 to R9, with automatic logout (decided 12/09/2026).  
> * 12/24/2026: v0.5. Added the quest round between R5 and R6, led by modifying quests. R7 no longer has a second reroll (decided 12/24/2026).  
> * 12/24/2026: v0.6. R6 also has the Well Rested\! and Forged Weekly\! streaks (decided 12/24/2026).  
> * 12/25/2026: v0.7. R7 also has a time on every log (B-083), built before Elite quests reach the app (decided 12/25/2026).  
> * 12/26/2026: v0.8. R7 also has simpler activities (B-084) and logs that remember the last amount (B-085), built before upgrades (decided 12/26/2026).  
> * 12/27/2026: v0.9. R8 (adaptive questing and hide similar quests) is on hold and out of the MVP, and R9 comes next (decided 12/27/2026). Simpler activities (R7.3b) are built after upgrades instead.  
> * 12/27/2026: v0.10. Notifications wait for the mobile app, so R9 is automatic logout and finishing yesterday's logout (decided 12/27/2026).  
> * 12/27/2026: v0.11. Boxing joins the catalog as R7.5, which finishes R7 (B-087, decided 12/27/2026).  
> * 12/28/2026: v0.12. R10 decided. Avatars move to R11, so they match the new look, and skill decay is in R10 instead of after the MVP (decided 12/28/2026).  
> * 12/28/2026: v0.13. Added R12: create your own activity, the fitness streak and new unlocks for Levels 14, 17 and 19 (decided 12/28/2026).  
> * 12/28/2026: v0.14. R11 also covers icons, log cards that show gains, reward screens and the daily login. Music and sound go in R12 (decided 12/28/2026).  
> * 12/28/2026: v0.15. Added two post-MVP ideas: daily effort orbs (B-092) and the day's journey (B-093).  
> * 12/28/2026: v0.16. R12's rules are decided: Level 14 unlocks faster skill swaps and Level 17 monthly reports. Quest chains (Level 19\) get their own round, R13 (decided 12/28/2026).  
> * 12/28/2026: v0.17. R12 also has the guild doors at login and at the end of the day (B-095, decided 12/28/2026).  
> * 12/28/2026: v0.18. R11 ends with shorter text on every screen (B-096, decided 12/28/2026).  
> * 12/29/2026: v0.19. R12 starts with logging for another day (B-100, decided 12/29/2026).  
> * 12/30/2026: v0.20. R12 no longer includes unlocks for Levels 14 and 17, which are left open (B-090, decided 12/30/2026).  
> * 12/30/2026: v0.21. R13 is the black book look, with three new avatars, turning pages, the guild doors, the hall and its orbs, and the day's journey. R12 ends with music and sound, and quest chains move to R14 (decided 12/30/2026).