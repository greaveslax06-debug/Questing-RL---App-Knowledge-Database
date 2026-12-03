<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/17XTRbGRrB6gp2RVGEwyWvsm5vPrPn99Ox1-_WPBQ-Dk/edit | Exported 2026-12-03 -->

# **Vertical Slice Scope**

Version: 0.2  
Status: Draft  
Last Updated: 12/03/2026  
Owner: Travis  
Related: \[TECH\_DOCUMENTATION\]Questing RL Development Workflow, \[PROGRESSION\]QUEST\_SYSTEM, \[PRODUCT\]ACTIVITY\_CATALOG, \[PROGRESSION\]XP\_TABLES, \[PROGRESSION\]LEVEL\_UNLOCKS, \[PRODUCT\]CHARACTER\_CREATION, \[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES, \[PRODUCT\]MVP\_FUNCTIONAL\_REQUIREMENTS

## **Purpose**

The vertical slice is the first build of Questing RL: the smallest version that works end to end. It proves the core loop before the rest of the MVP is built on top of it.  
**Goal:** a player can log what they did, get and track quests, and feel rewarded when they complete them.

## **Platform**

> * A web app built with Claude Code, using Next.js, Prisma and PostgreSQL (\[ROADMAP\]MVP Development Roadmap).  
> * It works on phone-sized screens.  
> * It's structured so a mobile app can be added later: all game rules run on the server behind API routes, and the web pages only call those routes. A future mobile app can use the same API.  
> * Sign-in with Google (decided 11/30/2026). No passwords are stored.  
> * Current look (temporary, to be redesigned): parchment colors in light mode, a lantern-lit tavern palette in dark mode, a gold accent, Cinzel headings, and emoji as placeholder icons in the moments. It isn't a design decision; a design system replaces it in the redesign.

## **In the Slice**

### **Account and character**

> * Google sign-in.  
> * Short character creation: character name, 1 to 5 starter skills from any categories (empty slots can be filled later), time zone, and sleep schedule (bedtime and wake time), which sets when the game day changes.  
> * Character sheet, split into tabs (Character, Quest log, Skills, Achievements): level, XP and progress to the next level, the skills in slots with their levels, and active quests.  
> * Skill slots: the five starter slots, plus a new slot at Levels 4, 8 and so on (\[PROGRESSION\]LEVEL\_UNLOCKS).

### **Logging**

> * The activity catalog, loaded from the catalog spreadsheet.  
> * Log an activity by choosing it and entering an amount, and see today's logs.  
> * Log corrections: edit or delete today's logs (\[PRODUCT\]ACTIVITY\_CATALOG, Log Corrections).  
> * Character XP from logs, with the daily limits in \[PRODUCT\]ACTIVITY\_CATALOG.  
> * Skill XP from logs, and skill levels on the skill XP curve in \[PROGRESSION\]XP\_TABLES. A skill in a slot reaches Level 1 with its first log. Activities for skills that aren't in a slot are logged but give no skill XP.

### **Quests**

> * One Standard quest slot at Level 1, with more at Levels 3, 6, 9 and so on (\[PROGRESSION\]LEVEL\_UNLOCKS).  
> * Quest offers of 3 cards, with one reroll per card, saved on the server.  
> * Cards are dealt at random from Standard activities for the player's slotted skills. If those can't fill the offer, the rest come from other skills in the same categories, then from the whole catalog, and rerolls follow the same order. Never an activity already in an active quest, and never a Sleep skill activity (decided 12/02/2026).  
> * Base XP is rolled when the card is dealt (10 to 25).  
> * Quest progress follows the Quest Progress rules in \[PROGRESSION\]QUEST\_SYSTEM.  
> * New-day choice: keep or swap each unfinished quest.

### **Rewards and feedback**

> * Completing a quest: character XP, a completion moment, then a new offer for that slot.  
> * Character level-ups (\[PROGRESSION\]XP\_TABLES) and skill level-ups, each with a level-up moment.  
> * A "New skill" moment when a skill reaches Level 1\.  
> * The Challenge Accepted achievement (50 XP), so the first completed quest always reaches Level 2\.

### **Days and rules**

> * The game day follows the player's time zone and sleep schedule (\[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES).  
> * All rules and rewards are decided on the server.

## **Not in the Slice**

> * Elite quests and Elite slots, quest upgrades and rarity, the 4th card, the second reroll, and "hide similar quests".  
> * Adaptive questing: interest points, draw groups and weighting.  
> * Attributes, load pools, diminishing returns and the room check.  
> * Buffs and debuffs, the sleep system, the logout ritual, streaks and notifications.  
> * The rest of character creation: birth year, sex, weight, activity frequency, exercise limitation, interests and avatars.  
> * Achievements other than Challenge Accepted.  
> * Level unlocks other than quest and skill slots. The "next unlock" line and the level-up moment name only quest and skill slot unlocks (decided 12/02/2026).  
> * Swapping skills between slots.  
> * Milestones, currency, Missed Day Entry and finishing yesterday's logout.

## **Gray Areas Decided 11/30/2026**

> * Sign-in: real accounts with Google sign-in.  
> * Skill XP, skill levels and skill slots: in.  
> * Challenge Accepted achievement: in.  
> * New-day keep or swap: in.  
> * Log corrections: in.  
> * Platform: a web app now, structured to support mobile later.

## **Done When**

> * A new player signs in with Google, creates a character and sees their first quest offer.  
> * They log activities, watch the quest progress, complete it, and see the XP, level-up and Challenge Accepted moments.  
> * Skills level up from logs, starting with a "New skill" moment.  
> * On the next game day, they're offered keep or swap for an unfinished quest.  
> * A wrong log can be corrected, and XP and quest progress update to match.  
> * Progress is the same after signing out and back in, and on another device.

## **Next Steps**

> * CLAUDE.md: the instructions file Claude Code reads first in the repository.  
> * Implementation spec: the build order for this slice.  
> * Schema pass: apply the Data Needed changes to schema.prisma.

## **Change Log**

> * 11/30/2026: v0.1 created. Core loop of logging, quests and rewards. Google sign-in, skill XP and slots, the Challenge Accepted achievement, new-day keep or swap and log corrections are in. Web app structured for mobile later.  
> * 12/03/2026: v0.2. Updated from the build: 1 to 5 starter skills, card fallbacks, no Sleep quests, character sheet tabs.  
> * 12/03/2026: Current look recorded under Platform as temporary.