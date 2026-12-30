<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1Z5hKXBQkyoPrQVQuSccUkf7Ey8o7pWos_XlCfXwHNgE/edit | Exported 2026-12-30 -->

# **Level Unlocks**

**Version: 0.14**  
**Status:** Draft  
**Last Updated: 12/30/2026**  
**Owner:** Travis  
**Related:** [\[PRODUCT\]CORE\_DESIGN\_PRINCIPLES](https://docs.google.com/document/d/1NcxW5eoDpkytSCMkMYHIOmqkvvq8BPd2bvaUUP6ZiVQ/edit), [\[PROGRESSION\]XP\_TABLES](https://docs.google.com/document/d/1MYgLWDGMMMs52PCXA939EKlNm5IOMwF6y2dq8Pg3PtU/edit), [\[PRODUCT\]ACTIVITY\_CATALOG](https://docs.google.com/document/d/1IcxU-UVlSA1vQXd38m4ZQQS6CN2XtIwVCiNsK9BJdag/edit), [\[PROGRESSION\]LIFE\_CATEGORIES](https://docs.google.com/document/d/1AC7Nae9V7kfda9tO11huJlTXp0wDXNgZJacl13mJzYo/edit), \[PROGRESSION\]QUEST\_SYSTEM

## **Purpose**

This is the single source of truth for what each character level unlocks. Other documents should link here instead of keeping their own lists.  
It puts Core Design Principle \#3, Leveling Unlocks Depth, into practice. Leveling mainly unlocks **what the player can track**: more skill slots, more quest slots and new systems. A new player starts with a small, clear set, and the app's full depth opens up as the character grows.

## **Unlock Rules**

> * **Something new at every level.** Every level from 2 to 30 unlocks at least one thing.  
> * **Standard quest slots every 3 levels.** Levels 3, 6, 9 and so on to 30 each add one Standard quest slot. Elite quest slots open at Levels 5 and 20\.  
> * **Skill slots every 4 levels.** Levels 4, 8, 12 and so on to 28 each add one skill slot.  
> * **Other levels unlock a system or feature**, so no level-up feels empty.  
> * **Major levels (10, 20, 30\) mark turning points.** Each one comes with a title, a look back at the player's progress and a new kind of goal.  
> * **Announced at level-up.** The level-up screen shows what just unlocked.  
> * **The next unlock is always visible.** The character sheet shows it ("Level 5: Elite Quests"), so there's always something to look forward to. In the vertical slice it names only quest and skill slot unlocks, since the others aren't built (decided 12/02/2026).  
> * **Unlocks are never taken away. Unlocks come from character level only, and the character level never goes down, not even after a log correction (decided 12/03/2026, see \[PROGRESSION\]CHARACTER\_AND\_MASTERY).**  
> * **Unlocks follow the XP curve.** Early levels come within days, so early unlocks are small and frequent. Later levels take weeks, so later unlocks are bigger.

## **Slots**

### **Skill slots**

> * A skill slot is a skill the player is actively leveling and tracking.  
> * **Level 1: 5 skill slots. During onboarding the player fills 1 to 5 of them with skills from any categories, and can fill the rest at any time (decided 12/02/2026).**  
> * **New skill slots are flexible.** The player chooses which category gets the new slot. An empty slot, or a swap, suggests up to 3 skills the player has logged most in the last 90 days that aren't in a slot (decided 12/28/2026).  
> * From Level 28 on: 12 skill slots.  
> * Swapping skills: a player can swap the skill in a slot for a different one, once every 14 days per slot. The old skill keeps its XP, with no decay while it's out of a slot, and any logs made in the meantime are added when it's swapped back in. The 14 days start after a swap, not when a slot is first filled, so a wrong pick can be fixed right away. Active quests for the old skill stay, and cards for it that haven't been picked are replaced, without using a reroll (decided 12/28/2026).

### **Quest slots**

> * There are two kinds of quest slot, and each holds only its own kind of quest. How quests are offered, picked and refilled is in \[PROGRESSION\]QUEST\_SYSTEM.  
> * **Standard quest slots:** 1 at Level 1, then one more every 3 levels, up to 11 at Level 30\.  
> * **Elite quest slots:** 1 at Level 5 and 2 at Level 20\. Elite quests are bigger goals with a 7-day timer. After a completed Elite quest, its slot deals new cards 3 game days later (decided 12/25/2026).

### **Activities for skills that aren't in a slot**

The Activity Catalog holds every activity and skill. Slots decide which skills a player is tracking. When a player logs an activity whose skill isn't in one of their slots (for example, Photography when their only Hobbies skill is Guitar):

> * The activity is logged and saved in the player's history.  
> * It shows its real activity and skill names (decided 12/03/2026; the earlier rule that hid them was dropped).  
> * The log earns mastery XP by the usual rules, but it's kept out of sight until the skill is in a slot (decided 12/22/2026, see \[PROGRESSION\]CHARACTER\_AND\_MASTERY). The usual small character XP still applies.  
> * Quest cards come from the player's slotted skills first. Only when those can't fill an offer do cards come from other skills in the same categories, then from the whole catalog (decided 12/02/2026).  
> * The log counts toward skill suggestions, so the app can suggest Photography when the player has an empty slot or swaps a skill (decided 12/28/2026).

## **Quest Upgrades**

From Level 10, right after the player picks a quest card, the game may offer to upgrade it to a rarer version. An upgraded quest is harder and gives a bigger reward. The player can accept the upgrade or keep the quest as it was. Quests are color-coded by rarity: Common (grey), Uncommon (green), Rare (blue) and Epic (purple).

### **Upgrade odds**

* Levels 1 to 9: no upgrade offers.  
* Levels 10 to 19: 30% Uncommon. No offer the other 70% of the time.  
* Levels 20 to 29: 60% Uncommon, 20% Rare, 2% Epic. No offer the other 18% of the time.  
* Level 30: 40% Uncommon, 40% Rare, 6% Epic. No offer the other 14% of the time.

### **Upgrade rules**

* One roll per quest. The server rolls once, right after the player picks a quest card. Upgrades are never shown on the cards, so rerolling cards can't be used to fish for an upgrade.  
* At most one upgrade is offered per quest, at the tier that was rolled. It steps down to a lower tier when the slot is capped after a drop, or when the rolled tier needs a version that's sealed for the player (decided 12/25/2026). The player answers the offer as part of accepting the quest, before it starts (decided 12/26/2026).  
* For Standard quests, harder means a heavier version of the same activity from the Activity Catalog. Uncommon uses the Moderate version, Rare uses the Heavy version and Epic uses the Heavy version with double the target. For example, a short walk (15 minutes) becomes a brisk walk (30 minutes) at Uncommon, a long walk (60 minutes) at Rare and a 120-minute long walk at Epic. For Elite quests, an upgrade adds related activities instead: Uncommon adds 1, Rare adds 2, and Epic adds 2 with every objective one version heavier (see \[PROGRESSION\]QUEST\_SYSTEM).  
* A bigger reward means character XP is multiplied by 1.5 for Uncommon, 2 for Rare and 3 for Epic, and the heavier activity version gives more skill XP, more attribute points and stronger buffs. Upgrades never multiply currency (currency multipliers were dropped on 11/24/2026). The XP multipliers are also listed in [\[PROGRESSION\]XP\_TABLES](https://docs.google.com/document/d/1MYgLWDGMMMs52PCXA939EKlNm5IOMwF6y2dq8Pg3PtU/edit).  
* Declining an upgrade costs nothing. The quest stays at its normal difficulty, and declining the upgrade doesn't count as declining the quest for interest scores.  
* Upgrades apply to Standard and Elite quests, but not to modified ones (decided 12/24/2026). Skill cards that weren't modified get the roll too (decided 12/25/2026). An upgraded quest still uses one quest slot. After the MVP, upgrade offers will also check readiness: a Rare or Epic upgrade is offered only when the player's attribute level and recent training load can handle it (see [\[PROGRESSION\]ATTRIBUTES](https://docs.google.com/document/d/1I6-awI409J4xLpGyYjlLe0COdXKP2qAE7eC5zW1TDc0/edit)).

## **Unlock Schedule**

Approximate times come from \[PROGRESSION\]XP\_TABLES (about 650 XP per week). "Post-MVP" items are shown so the full schedule can be planned now. See "MVP Coverage" below. The times were checked on 12/25/2026 with Elite quests and upgrades included, and stay as they are until there's real play data (see \[PROGRESSION\]XP\_TABLES, Character Levels).

| Level | Approx. Time | Unlock | Type | MVP |
| :---- | :---- | :---- | :---- | :---- |
| 1 | Start | **Starting kit:** character sheet, 5 skill slots, 1 Standard quest slot, quest cards (3 cards per offer, 3 rerolls a day for each slot), logout log, streak counter, achievements, and the seven attributes on the character sheet. | Start | MVP |
| 2 | Day 1 | **Modify quests:** the player can change a card's activity, version and target before picking it, and create a quest from an attribute or a skill. A short guided walkthrough shows how the first time. **Status effects:** buffs and debuffs appear on the character sheet. A good night's sleep can now grant Well Rested. | System | MVP |
| 3 | \~2 days | **Standard quest slot** (2 total). | Quest slot | MVP |
| 4 | \~3 days | **Skill slot** (6 total). The first flexible slot: the player picks the category. | Skill slot | MVP |
| 5 | \~6 days | **Elite quests** and the first Elite quest slot. Elite quests are bigger goals with a 7-day timer, such as an overnight camping trip or 3 gym sessions in a week. Arrives right as the player finishes their first week. Loremancer Kren's Codex opens too, with its first entry (see below). | System | MVP |
| 6 | \~1 week | **Standard quest slot** (3 total). | Quest slot | MVP |
| 7 | \~2 weeks | **Login ritual:** each morning, the player can pick up to 3 active quests as the day's focus (see Daily Focus below). | System | MVP |
| 8 | \~2 weeks | **Skill slot** (7 total). | Skill slot | MVP |
| 9 | \~3 weeks | **Standard quest slot** (4 total). | Quest slot | MVP |
| **10** | \~1 month | **MAJOR: Adventurer.** Quest upgrades begin: right after the player picks a quest, there's a 30% chance it can be upgraded to Uncommon (harder, with a bigger reward). The player earns their first identity title, based on the specialization they've invested in most (for example, "Musician"). A recap shows what they've done since Level 1\. The Level 10 achievement (250 XP) is awarded. | Major | MVP (title and recap can start simple) |
| 11 | \~5 weeks | **Fourth quest card.** Every quest offer deals 4 cards instead of 3, Standard and Elite. Offers already open keep 3 until new cards are dealt. The shop, where gold buys extras such as cosmetics, opens at this level in a later phase. | System | MVP |
| 12 | \~6 weeks | **Skill slot** (8 total) and **Standard quest slot** (5 total). The first double unlock. | Both slots | MVP |
| 13 | \~7 weeks | **Skill upkeep:** attributes and skill mastery start to fade when they go unused, with a warning first and faster recovery (see Skill Upkeep below). Introduced once the player has habits worth keeping. | Rule | MVP |
| 14 | \~8 weeks | **Open:** left blank on purpose until something fits it (B-090, decided 12/30/2026). | \- | Open |
| 15 | \~2.2 months | **Standard quest slot** (6 total). Lands near the point where research suggests many habits become automatic (a median of about 66 days, Lally et al., 2009). | Quest slot | MVP |
| 16 | \~2.5 months | **Skill slot** (9 total). | Skill slot | MVP |
| 17 | \~2.9 months | **Open:** left blank on purpose until something fits it (B-090, decided 12/30/2026). | \- | Open |
| 18 | \~3.4 months | **Standard quest slot** (7 total). | Quest slot | MVP |
| 19 | \~3.9 months | **Quest chains:** linked quests that build toward a bigger goal. | System | Round 14 |
| **20** | \~4.4 months | **MAJOR: Veteran.** Skill slot (10 total) and a second Elite quest slot. The identity title advances a tier. Quest upgrade odds improve: 60% Uncommon, 20% Rare and 2% Epic. A recap of everything since Level 10\. | Major | MVP |
| 21 | \~4.9 months | **Standard quest slot** (8 total). | Quest slot | MVP |
| 22 | \~5.5 months | **Write your own quests:** goals that aren't in the catalog, with rewards set by type and daily caps. | Feature | Post-MVP |
| 23 | \~6.2 months | **Skill trees:** specialization paths within a skill. | System | Post-MVP |
| 24 | \~6.9 months | **Skill slot** (11 total) and **Standard quest slot** (9 total). | Both slots | MVP |
| 25 | \~7.6 months | **Mentor's Trial:** an Epic milestone quest set by the mentor of the player's strongest category. The Level 25 achievement (1,000 XP) is awarded. | Feature | Post-MVP |
| 26 | \~8.4 months | **Guilds:** accountability groups with shared goals. | System | Post-MVP |
| 27 | \~9.2 months | **Standard quest slot** (10 total). | Quest slot | MVP |
| 28 | \~10.1 months | **Skill slot** (12 total). | Skill slot | MVP |
| 29 | \~11 months | **Legacy Journal:** the year's journal wins and milestones gathered in one place. | Feature | Post-MVP |
| **30** | \~1 year | **MAJOR: Legend.** Standard quest slot (11 total). Quest upgrade odds improve again: 40% Uncommon, 40% Rare and 6% Epic. Final identity title. A "Year in Review" of the player's whole journey. Skills keep leveling toward Level 50 after the character reaches the cap. | Major | Quest slot MVP. Year in Review post-MVP |

## **Slot Totals by Level**

| Level | Skill Slots | Standard Quest Slots | Elite Quest Slots |
| :---- | :---- | :---- | :---- |
| 1-2 | 5 | 1 | 0 |
| 3 | 5 | 2 | 0 |
| 4 | 6 | 2 | 0 |
| 5 | 6 | 2 | 1 |
| 6-7 | 6 | 3 | 1 |
| 8 | 7 | 3 | 1 |
| 9-11 | 7 | 4 | 1 |
| 12-14 | 8 | 5 | 1 |
| 15 | 8 | 6 | 1 |
| 16-17 | 9 | 6 | 1 |
| 18-19 | 9 | 7 | 1 |
| 20 | 10 | 7 | 2 |
| 21-23 | 10 | 8 | 2 |
| 24-26 | 11 | 9 | 2 |
| 27 | 11 | 10 | 2 |
| 28-29 | 12 | 10 | 2 |
| 30 | 12 | 11 | 2 |

Slot counts can be calculated from character level, so they don't need their own database columns: skill slots \= 5 \+ floor(level ÷ 4\) up to 12, Standard quest slots \= 1 \+ floor(level ÷ 3), and Elite quest slots are 1 from Level 5 and 2 from Level 20\.

## **Daily Focus**

The login ritual at Level 7 (decided 12/28/2026).

* The player picks up to 3 active quests as the day's focus. Standard and Elite quests both count.  
* The question comes after the other morning questions: finishing yesterday, the streaks and the sleep check-in. It can be skipped, and it isn't asked when there are no active quests.  
* The focus can be set or changed from the quest log until midnight. Focus quests show at the top of the quest log.  
* End the day shows how they went: finished, moved forward or not started, without blame.  
* It pays no extra XP.

## **Identity Titles**

From Level 10, the player has a title for what they do most, such as Musician. The titles are on the Titles tab of the \[DATA\_SCHEMAS\]ACTIVITY\_CATALOG spreadsheet, one per specialization in three tiers (decided 12/28/2026).

* The title follows the specialization with the most mastery XP from logged activities in the last 90 days. The sleep check-in doesn't count, or its daily mastery XP would make most players a Rest Keeper.  
* Only skills in a slot count. The specialization is the activity's own, so Endurance logs can count toward Cardio or Outdoor Training.  
* On a tie, or with nothing logged in 90 days, the player keeps the title they have.  
* The app checks once a day, at the first visit. A new title gets its own moment.  
* From Round 11, the avatar's look also changes at Levels 10, 20 and 30, alongside the title (decided 12/28/2026).  
* The tier follows the character level: the first at Level 10, the second at 20 and the third at 30\.

## **Level Recaps**

One screen at Level 10, covering everything since Level 1, and one at Level 20, covering everything since Level 10 (decided 12/28/2026).

* It shows the title, quests completed, time logged, top skills, best streak and attributes gained.  
* It opens once at the level-up, and stays on the Achievements tab to open again.  
* A player who is already past the level when this is built gets the title and the recap at their next visit.

## **Monthly Reports**

* Set aside, with no level or round (decided 12/30/2026). The idea: the player gets a report on each calendar month, with progress across categories and skills.  
* It shows the activities and time logged in each category, the skills that grew most, quests completed and attributes gained, each next to the month before (proposed 12/28/2026).  
* It opens once, at the first visit of the next month, and stays on the Achievements tab with the recaps. The first one covers the month it unlocks (proposed 12/28/2026).

## **Skill Upkeep**

From Level 13, attributes and skill mastery fade when they go unused (decided 12/28/2026). The rules are in \[PROGRESSION\]ATTRIBUTES (Decay and Recovery), and mastery follows the same ones (\[PROGRESSION\]CHARACTER\_AND\_MASTERY).

## **Loremancer Kren's Codex**

Short explanations of the behavioral science behind the app. They're introductory, so they start early: one at each level from 5 to 12 (decided 12/28/2026). An entry stays open once unlocked. The level-up screen and the next unlock name them.

At Level 5, the level-up screen shows the Codex first, then names Elite quests briefly. Elite quests are introduced again the next time the player opens the quest log (decided 12/28/2026).

**The entries (approved 12/28/2026):**

* Level 5, Why habits take their time: "Scholars in London followed 96 people, each building one new habit. It typically took about 66 days to feel automatic, but for some it was 18 and for others about 254\. If yours still takes effort, you aren't behind. You're on the road." (Lally and colleagues, 2010\)  
* Level 6, Why you choose your quests: "Motivation lasts longer when three needs are met: choosing for yourself, feeling capable and feeling connected to others. That's why you pick your cards, change them, and drop what doesn't fit." (Ryan and Deci, 2000\)  
* Level 7, If this, then that: "In 94 tests, people who planned the moment to act did better at reaching their goals. Try it with today's focus: if it's 7 o'clock, then I stretch." (Gollwitzer and Sheeran, 2006\)  
* Level 8, Why we write it down: "Across 138 studies, people who were asked to track their progress were more likely to reach their goals, and it helped more when they recorded it. Your logbook is that record." (Harkin and colleagues, 2016\)  
* Level 9, One missed day: "In that study of 96 people and their habits, missing one day made no real difference. Ilyra grants her Grace for the same reason. What counts is that you came back." (Lally and colleagues, 2010\)  
* Level 10, The pull of a nearly full bar: "Customers at a cafe bought coffee more often as their free cup drew near. We push harder when the end is in sight, so your quests keep it close." (Kivetz and colleagues, 2006\)  
* Level 11, Why rest counts: "Training only works when hard effort is matched with recovery. Push without rest for too long and you get worse, not better. That's why a full day pays less, and why your body has a say." (Meeusen and colleagues, 2013\)  
* Level 12, Little and often: "A review of 317 experiments looked at how study is spread out. Learning split over several days tends to last longer than the same hours crammed into one. Return often, even briefly." (Cepeda and colleagues, 2006\)

## **MVP Coverage**

> * Every level from 1 to 21 has an MVP unlock except Levels 14 and 17, which are left open for now, and Level 19, whose quest chains get a round of their own, Round 14 (B-090, decided 12/30/2026). A consistent player reaches Level 21 in about 5 months.  
> * From Level 22 on, some levels only have post-MVP unlocks. Players won't reach those levels for 5 or more months after launch, so those features can ship after the MVP without leaving early players short.  
> * Until a post-MVP unlock ships, its level still shows the level-up celebration and the next unlock.

## **Open Decisions**

> * **Swapping skills:** decided 11/24/2026. See Skill slots above.  
> * **Quest slot rules:** decided 11/29/2026. Standard and Elite quests have separate slots, and Milestone quests are a later phase. See \[PROGRESSION\]QUEST\_SYSTEM.  
> * **Identity titles:** decided 11/24/2026. One title per specialization in three tiers (Levels 10, 20 and 30), listed on the Titles tab of the \[DATA\_SCHEMAS\]ACTIVITY\_CATALOG spreadsheet. The title follows the player's current top specialization, so it changes if their habits change, and it names what the player does, never their personality. How the top specialization is worked out was decided 12/28/2026. See Identity Titles above.  
> * **Hobbies mentor:** decided 12/04/2026. Bard Wren (\[PROGRESSION\]LIFE\_CATEGORIES), so every category has a mentor for Level 25\.  
> * **Upgrade rewards:** decided 11/22/2026. Character XP ×1.5 for Uncommon, ×2 for Rare and ×3 for Epic. Skill XP, attribute points and buffs come from the activity version. Currency multipliers were dropped on 11/24/2026, so upgrades never multiply currency.  
> * **Upgrade difficulty:** decided 11/22/2026. Uncommon uses the activity's Moderate version, Rare uses the Heavy version and Epic uses the Heavy version with double the target, for Standard quests. Elite quest upgrades add related activities instead (decided 11/29/2026). See \[PRODUCT\]ACTIVITY\_CATALOG.  
> * **Level 30 upgrade odds:** decided 11/24/2026. 40% Uncommon, 40% Rare and 6% Epic: Uncommon down from 60%, Rare doubled from 20% and Epic tripled from 2%.  
> * **Quest upgrades in the MVP:** decided 11/24/2026, then reversed the same day. Quest upgrades are in the MVP, starting at Level 10\.

## **Change Log**

> * 11/22/2026: v0.1 created. A quest slot every 3 levels, a skill slot every 4 levels, a system or feature unlock at every other level, and major unlocks at Levels 10, 20 and 30\. Rule added for activities whose skill isn't in a slot.  
> * 11/22/2026: Quest upgrades added. From Level 10, selected quests can be offered as Uncommon (30%). From Level 20: Uncommon 60%, Rare 20%, Epic 2%. Later the same day: rarity colors set (grey, green, blue, purple), character XP multipliers confirmed, and upgrades now use heavier activity versions from the catalog.  
> * 11/24/2026: Currency moved to a later phase. The Level 1 gold balance is removed, and Level 11 now unlocks one free quest reroll per day (the shop opens there in a later phase). Quest upgrades confirmed out of the MVP. Skill swaps allowed once every 14 days per slot. Identity titles added to the catalog's Titles tab. Attributes added to the Level 1 character sheet.  
> * 11/24/2026 (later the same day): Quest upgrades are back in the MVP. Level 30 odds set to 40% Uncommon, 40% Rare and 6% Epic. Currency multipliers dropped.  
> * 11/29/2026: v0.2. Quest slots split into Standard slots (1 at Level 1, one more every 3 levels, 11 at Level 30\) and Elite slots (Levels 5 and 20). Daily and Weekly quests renamed Standard and Elite quests, and Milestone quests moved to a later phase. Level 5 now unlocks Elite quests, Level 10 no longer unlocks Milestone quests, Level 11 unlocks a fourth quest card in place of the daily reroll, and Level 20 adds a second Elite slot and a second reroll per card. Upgrades are rolled right after the pick. The grey rarity is renamed Common. Rules in \[PROGRESSION\]QUEST\_SYSTEM.  
> * 12/03/2026: v0.3. Level 1 skill slots are filled with 1 to 5 skills from any categories. Quest cards fall back to other skills when the slotted skills can't fill an offer.  
> * 12/03/2026: Character level never goes down, so unlocks are permanent. Activities for unslotted skills show their real names. In the slice, the next unlock names only slot unlocks.  
> * 12/24/2026: v0.4. Level 2 also unlocks modifying quests and creating them from an attribute or a skill, and Level 22 becomes writing your own quests. Rerolls are 3 a day for each slot, and Level 20 no longer adds a second reroll (decided 12/24/2026). Logs for unslotted skills earn mastery that shows once the skill is slotted (decided 12/22/2026).  
> * 12/24/2026: v0.5. Modified quests don't get upgrades (decided 12/24/2026).  
> * 12/25/2026: v0.6. Round 7 decided: upgrades step down for the rarity cap and the exercise limitation, unmodified skill cards get the roll, and a completed Elite quest's slot waits 3 game days. The level times were checked and stay as they are (B-019, decided 12/25/2026).  
> * 12/26/2026: v0.7. An upgrade offer is answered as part of accepting the quest (decided 12/26/2026).  
> * 12/27/2026: v0.8. Interest scores are on hold, so skill suggestions and identity titles need another basis by Round 10 (decided 12/27/2026). The better upgrade odds at Levels 20 and 30 are named as unlocks, like upgrades at Level 10 (as built in R7.4).  
> * 12/28/2026: v0.9. Round 10 decided: the daily focus (Level 7), identity titles and recaps (Levels 10, 20 and 30), skill upkeep for attributes and mastery in the MVP (Level 13), Kren's Codex, skill swaps and skill suggestions (decided 12/28/2026).  
> * 12/28/2026: v0.10. The Codex starts at Level 5, with one entry at each level to 12, and its entries are approved. Level 5 shows the Codex first, then Elite quests. Levels 14, 17 and 19 wait for new unlocks (B-090, decided 12/28/2026).  
> * 12/28/2026: v0.11. The avatar's look changes at Levels 10, 20 and 30, from Round 11 (decided 12/28/2026).  
> * 12/28/2026: v0.12. Level 14 unlocks faster skill swaps and Level 17 monthly reports, both in Round 12\. Level 19 keeps quest chains, in Round 13 (decided 12/28/2026).  
> * 12/30/2026: v0.13. Levels 14 and 17 are left open. Faster skill swaps and monthly reports are set aside as ideas (B-090, decided 12/30/2026).  
> * 12/30/2026: v0.14. Quest chains at Level 19 move to Round 14 (decided 12/30/2026).