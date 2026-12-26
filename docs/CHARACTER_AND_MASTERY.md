<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/19SrS3DK3ZywcwtGcVKIeVBD21mhs-JQZfgU0Etf5-WY/edit | Exported 2026-12-25 -->

# **Character Level and Skill Mastery**

Version: 0.3  
Status: Draft  
Last Updated: 12/25/2026  
Owner: Travis  
Related: \[PROGRESSION\]XP\_TABLES, \[PROGRESSION\]SKILL PROGRESSION, \[PROGRESSION\]LEVEL\_UNLOCKS, \[PRODUCT\]ACTIVITY\_CATALOG, \[PROGRESSION\]QUEST\_SYSTEM

## **Purpose**

Questing RL has two kinds of progress, and they behave differently on purpose. This document is the single source of truth for how they differ. The numbers (curves and costs) stay in \[PROGRESSION\]XP\_TABLES.

## **Two Kinds of Progress**

|  | Character level | Skill mastery |
| :---- | :---- | :---- |
| What it means | Your overall journey | How sharp one skill is |
| Range | Level 1 to 30 | Mastery 1 to 50, per skill |
| Earned from | Quests, achievements and activity logs (character XP) | Activity logs for that skill, whether or not it's in a skill slot (mastery XP) |
| Can it go down? | Never | Yes: through decay (after the MVP) and log corrections |
| What it unlocks | Everything in \[PROGRESSION\]LEVEL\_UNLOCKS: slots, systems and features | Nothing. Mastery is recognition, not a key. |

## **Naming**

> * "Level" always means the character level.  
> * Skills have **mastery**: "Climbing, Mastery 7", not "Climbing Level 7". Skill XP is shown as mastery XP. The tier names in \[PROGRESSION\]SKILL PROGRESSION (Beginner to Master) stay.  
> * Older documents still say "skill level". Read it as mastery until they're updated.

## **Character Level**

> * **The level never goes down.** The character's level is the highest level they've reached (decided 12/03/2026).  
> * **Unlocks are permanent.** Because they come from character level only, a slot or feature, once opened, is never taken away.  
> * **XP owed.** If a log correction takes back character XP, the level stays and the XP becomes owed. The XP bar shows what's owed, and new character XP repays it before progress toward the next level resumes. This keeps corrections honest: logging a fake workout and deleting it can't gain anything permanent.  
> * Character level has no decay.

## **Skill Mastery**

> * Each skill has its own mastery, from 1 to 50, on the curve in \[PROGRESSION\]XP\_TABLES (Skill Levels).  
> * **Mastery follows real life.** Every log earns mastery XP for its skill, including logs made before this rule. While a skill isn't in a slot, its mastery isn't shown anywhere and doesn't count toward achievements. When the player slots it, everything it has earned arrives at once, in one moment, along with any mastery achievements it already qualifies for (decided 12/22/2026).  
> * A skill reaches Mastery 1 with its first log, and that comes from its earliest remaining log, so deleting that log can take the skill back to "not started" (decided 12/02/2026, updated 12/22/2026). The Sleep skill can also start with a morning check-in of Decent or better (\[PROGRESSION\]SLEEP\_SYSTEM, decided 12/25/2026).  
> * **Mastery can go down.** A log correction can lower it, and the app warns before saving (decided 12/02/2026).  
> * **Decay (after the MVP):** a skill that goes unpracticed loses mastery XP, and can drop mastery levels (decided 12/03/2026). A skill out of its slot doesn't decay (\[PROGRESSION\]LEVEL\_UNLOCKS, Swapping skills). Timing and amounts are open decisions.

## **To Build**

The vertical slice currently lets a correction lower the character level, after a warning. To match this document:

> * Store the highest character level reached, and XP owed.  
> * Corrections never lower the character level. The warning before a correction covers mastery only.  
> * Show XP owed on the character XP bar.  
> * Rename "skill level" to "mastery" in the app's text.

## **Open Decisions**

> * Decay: after how long without practice, how fast, and whether it's capped (post-MVP).  
> * Whether a skill restores lost mastery faster than it first earned it (Skill Progression's "can be restored quickly").

## **Change Log**

> * 12/03/2026: v0.1 created. Character level never goes down and drives all unlocks; corrections create XP owed. Skills have mastery, which can drop through corrections and, after the MVP, decay.  
> * 12/24/2026: v0.2. Logs for skills that aren't in a slot earn mastery, kept hidden until the skill is slotted (decided 12/22/2026).  
> * 12/25/2026: v0.3. A sleep check-in of Decent or better can start the Sleep skill (decided 12/25/2026).