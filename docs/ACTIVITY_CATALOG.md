<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1IcxU-UVlSA1vQXd38m4ZQQS6CN2XtIwVCiNsK9BJdag/edit | Exported 2026-12-31 -->

# **Activity Catalog**

**Version: 0.26**  
**Status:** Draft, light version approved for MVP  
**Last Updated: 12/31/2026**  
**Owner:** Travis  
**Related:** [\[PROGRESSION\]LIFE\_CATEGORIES](https://docs.google.com/document/d/1AC7Nae9V7kfda9tO11huJlTXp0wDXNgZJacl13mJzYo/edit), [\[PROGRESSION\]XP\_TABLES](https://docs.google.com/document/d/1MYgLWDGMMMs52PCXA939EKlNm5IOMwF6y2dq8Pg3PtU/edit), [\[QA\]EXPLOIT\_AND\_ABUSE\_CHECKLIST](https://docs.google.com/document/d/1Mff8GoEUoDtLl7OWNuKBG0i-ib1Yyk-TG_TCfQHtaK4/edit), schema.prisma

## **Purpose**

The Activity Catalog is the list of real-world things a player can do and log: a gym workout, a 20-minute study session, a wind-down routine before bed. Activities are the building block that quests are made from. A quest is a target set on an activity ("Walk for 15 minutes", "Complete 3 gym workouts this week").  
If quests are what the world asks of the player, activities are what the player actually does. In RPG terms, logged activities are the monsters you kill along the way. Each one gives a little XP, and some of them count toward the quest you're on.

## **How Activities Fit**

**Category → Specialization → Skill → Activity → Quest**

> * **Category:** one of the five life categories (Fitness, Health, Career, Education, Hobbies).  
> * **Specialization:** a group of related skills and activities within a category (for example, Hobbies → Music, Art, Outdoors, Sports).  
> * **Skill:** what the player gets better at (Strength, Sleep, Programming).  
> * **Activity:** the specific action that trains the skill (Gym workout, Run, Sleep). Each activity comes in Light, Moderate and Heavy versions, for example a light, moderate or heavy gym session.  
> * **Quest:** a goal built on one activity, with a target amount. Standard quests have one activity and no timer. Elite quests have a 7-day timer and can add related activities when upgraded. See \[PROGRESSION\]QUEST\_SYSTEM.

Players don't track every skill at once. Each player has a limited number of skill slots, starting with 1 to 5 starter skills from any categories at Level 1 and growing as their character levels up. Activities for skills that aren't in a slot are still logged and count toward interest scores, show their real names, and earn mastery that shows once the skill is slotted. The player only gets quest cards for that skill when their slotted skills can't fill an offer. Full rules: [\[PROGRESSION\]LEVEL\_UNLOCKS](https://docs.google.com/document/d/1Z5hKXBQkyoPrQVQuSccUkf7Ey8o7pWos_XlCfXwHNgE/edit).

## **MVP Scope**

### **In the MVP (light version)**

> * A catalog of activities in the five categories (25 per category to start, and 28 active in Health since 12/25/2026), each in Light, Moderate and Heavy versions (408 rows, 24 of them retired), kept in a spreadsheet and seeded into the database in Phase 1\.  
> * Every Standard quest is built on exactly one activity. An Elite quest is built on one activity, and its upgrades can add related activities. Milestone quests are a later phase.  
> * Logging during the day by progressing or completing a quest.  
> * End-of-day logging at logout, with quick picks, a category dropdown and "Help me find it" search.  
> * Rewards from each logged activity: small character XP, skill XP, and buffs or debuffs where the activity has a rule for them.  
> * Logged activities count toward any matching active quest.

### **Post-MVP**

> * Search that understands synonyms or uses AI.  
> * Player-created activities.  
> * Moving activities to another category, and hiding activities (see [\[PRODUCT\]PLAYER\_CUSTOMIZATION (POST-MVP)](https://docs.google.com/document/d/1GYM4nw7eBksr3MJh_38bRVuW7WDCz_wuayXVbwk-mn0/edit)).  
> * A map of related activities across specializations (for example, Tennis and Running) for adjacent-interest suggestions. The MVP finds adjacent interests through the shared skill, specialization and category tiers of the interest scores.  
> * Quests generated automatically from a player's activity history.  
> * Identity titles aren't post-MVP any more: all three tiers come in Round 10 (decided 12/28/2026). See \[PROGRESSION\]LEVEL\_UNLOCKS.  
> * Expanding the catalog past 25 activities per category.

## **Core Rules**

> * Every activity belongs to exactly one category and trains exactly one primary skill. Category boundaries follow \[PROGRESSION\]LIFE\_CATEGORIES.  
> * Every activity has one unit (minutes, sessions, cups, pages and so on). Quest targets use the same unit.  
> * In the MVP, players log only activities from the catalog.  
> * One real-world action is logged once. It either counts through a quest or through the logout log, never both. Doing the same activity again (a second workout) is a separate action and can be logged.  
> * Rewards are calculated by the server from the catalog. The client only sends which activity and how much.  
> * From Round 11, every activity has an icon: its own if it has one, and otherwise its specialization's. Its color is its attribute's (\[ART\]VISUAL\_DIRECTION). The catalog has no icon column, because the app matches icons by activity group and specialization (B-058, decided 12/28/2026).  
> * Logging runs on the honor system, the same as quests. The server blocks software exploits but doesn't try to verify real life.

## **What a Logged Activity Gives**

| Reward | Rule |
| :---- | :---- |
| Character XP | Small, flat amount based on the activity's intensity (Light, Moderate or Heavy). Kept small on purpose: quests and achievements are the main source of character XP. The log screen shows it only as the day's total next to Today's logs; each log card shows the attribute points and any mastery-up it gave instead (decided 12/14/2026). |
| Skill XP | Goes to the activity's primary skill. Heavier versions give more. This is the main reward from an activity. It counts even when the skill isn't in a slot, and shows once the skill is slotted (decided 12/22/2026). |
| Attributes | Each activity raises one attribute (Strength, Endurance, Dexterity, Knowledge, Focus, Vitality or Charisma). Heavier versions give more attribute points, and points count even when the skill isn't in a slot. See [\[PROGRESSION\]ATTRIBUTES](https://docs.google.com/document/d/1I6-awI409J4xLpGyYjlLe0COdXKP2qAE7eC5zW1TDc0/edit). |
| Buffs and debuffs | Applied when the activity has a rule and the logged amount meets it. Examples: A good night's sleep gives Well Rested (set by the morning sleep check-in, see \[PROGRESSION\]SLEEP\_SYSTEM). Meditation gives Focused Mind. A buff starts with whatever the player does next, never with the log that earned it (decided 12/24/2026, \[PROGRESSION\]BUFFS\_DEBUFFS). |
| Quest progress | Adds the logged amount to every active quest it qualifies for. Logs add up, and logs of other activities can count too (rules in Quest Progress, \[PROGRESSION\]QUEST\_SYSTEM). |

Achievements stay separate. They give a flat amount of XP when unlocked, as listed in \[PROGRESSION\]XP\_TABLES, and activity history can be one of their unlock criteria (for example, "Log 10 workouts").  
When a logged activity finishes a quest, the player gets both the activity rewards and the quest reward, the same way killing the last monster in a kill quest gives monster XP and quest XP.

### **Proposed Reward Values (draft)**

These values are a starting point for the vertical slice. Each version also gives attribute points: Light 1, Moderate 2, Heavy 3\. The live values are in the Reference tab of the catalog spreadsheet, and final values move into \[PROGRESSION\]XP\_TABLES once the skill XP curve is set.

| Intensity | Character XP | Skill XP | Examples |
| :---- | :---- | :---- | :---- |
| Light | 2 | 5 | Drink water, stretch for 5 minutes, read 10 pages |
| Moderate | 3 | 10 | Walk 30 minutes, study session, guitar practice |
| Heavy | 5 | 20 | Gym workout, long run, full day hike |

> * **Daily cap on character XP from activities:** 15\. That's about 105 XP a week, around 16% on top of the 650 XP a week the level curve assumes. If that shortens the one-year curve too much, lower the cap or count activity XP inside the 650\.  
> * **Per-activity daily limit:** the same activity gives rewards for at most 2 logs per day, counting all its versions together (its activity group), so switching between Light, Moderate and Heavy can't give 6 rewarded logs (decided 12/02/2026). Further logs still count toward quests but give no XP. This stops splitting one walk into ten 3-minute logs.  
> * **Maximum amount per log:** each activity has a ceiling (for example, 600 minutes) so a typo or edited request can't finish an Elite quest in one log.  
> * **Diminishing returns:** character and skill XP from logs are reduced by load pool fill, the same way as Standard quest XP. See \[PROGRESSION\]QUEST\_SYSTEM and \[PROGRESSION\]ATTRIBUTES. Each log pays the average of the bands its own load covers: a log that takes its pool from 0.5 to 1.5 full pays 75%. Splitting a session into several logs gets the same reduction as one log, because the parts cover the same bands. The XP itself stays a flat amount per log, whatever its length, so two short logs pay more than one long one; the limit of 2 rewarded logs per activity and the 15 XP daily cap keep that small (decided 12/13/2026). A log's XP is set when it's logged and never changes afterward: a new log decides only its own XP, even if something that sets the day's pay (a training answer, the birth year, a rule change) changed in between. A correction or a deleted log is different: the day's later logs are worked out again, so a log that was reduced because of a mistaken log gets the pay it should have had (decided 12/14/2026). A log added with an earlier time changes only the buffs on what was done after it, so it can raise that XP but never lower it (decided 12/25/2026). XP is rounded to whole numbers, halves up, so a Light log in the 10% band gives 0 character XP, and the per-activity limit and the 15 XP daily cap apply after the reduction. Logs in the Recovery pool are never reduced (decided 12/12/2026).  
> * Buffs and debuffs: applied after diminishing returns and before the per-activity limit and the 15 XP daily cap, so a buff can't lift a day past the cap. The XP is rounded once, at the end (decided 12/24/2026, \[PROGRESSION\]BUFFS\_DEBUFFS).

## **Activity Versions and Quest Rarity**

Every activity has a Light, Moderate and Heavy version. New players are offered the lighter versions first. Heavier versions arrive with higher-rarity quests and give bigger skill, attribute and buff rewards.

* Common quests (grey) use the Light version. These version rules are for Standard quests. Elite quest upgrades add related activities instead (see \[PROGRESSION\]QUEST\_SYSTEM).  
* Uncommon quests (green) use the Moderate version.  
* Rare quests (blue) use the Heavy version.  
* Epic quests (purple) use the Heavy version with double the quest target.  
* Quest rarity multiplies character XP only: ×1.5 for Uncommon, ×2 for Rare and ×3 for Epic. Skill XP, attribute points and buffs come from the activity version itself.  
* Suggestions (quick picks and recommendations) start with Light versions, add Moderate versions at skill level 5 and Heavy versions at skill level 10\. These thresholds are proposals until the skill XP curve is set. After the MVP they're replaced by readiness, which looks at the player's attribute level and recent training load so suggestions grow with the player without overwhelming, straining or burning them out (see [\[PROGRESSION\]ATTRIBUTES](https://docs.google.com/document/d/1I6-awI409J4xLpGyYjlLe0COdXKP2qAE7eC5zW1TDc0/edit)).  
* Players can always log any version of an activity they actually did. For activities whose versions add up, the amount decides the version (see Logging Flows).

## **Logging Flows**

### **During the day: through quests**

When a player progresses or completes a quest, the system records an activity log for that quest's activity, marked as coming from a quest. Activity rewards are granted right away, and quest rewards are granted when the target is reached.

### **End of day: the logout log**

This is the logout ritual from \[PRODUCT\]CORE\_DESIGN\_PRINCIPLES. Full flow and the planned automatic logout: [\[PRODUCT\]LOGOUT\_RITUAL](https://docs.google.com/document/d/1IjObOTXR9tV_YRWLA06xN7iqo4oisHcOr9znevJnK7I/edit). Before logging out, the player is asked "What else did you do today?" and can add activities that weren't part of a quest.

> * **Quick picks: 8 one-tap buttons. First, activities that count toward one of the player's open quests; then the most logged; then the most recent. Remaining spots are filled from the catalog's default set, which is all a new player sees (decided 12/03/2026). Each activity shows only once (decided 12/26/2026).**  
> * **Category dropdown:** pick a category, then pick from its 25 activities.  
> * **Help me find it:** plain text search in three steps. An exact alias match comes first, with the alias shown. Activities whose name matches, in full or in part, come next. Under them, "Also known as" lists activities that match part of an alias. For example, "PT" lists Physical therapy (PT) first, then Elliptical (decided 12/24/2026). Each activity shows once, by its own name, with no Light, Moderate or Heavy tag. When the search matches one of an activity's separate actions, such as "driving range", the form opens on that one (B-084, decided 12/26/2026).  
> * The player confirms the amount. The form starts with the amount from their last log of that activity, or its smallest usual amount (the Light version's default) the first time. Turn in starts with what the quest still needs instead: a 15-minute run quest starts at 15, and at 10 once 5 minutes are logged (B-085, decided 12/26/2026). The last log is the one entered last, whatever time it was done, Missed Day Entry included. A search that fits several actions opens on the one logged last (as built in R7.3b).  
> * When it was done: every log has the time the player finished the activity. It starts at Now, and one tap picks This morning, This afternoon or another time. It can be any time in the current game day up to now, and until 3:00 AM also a time in the day that just ended. Earlier days go through Missed Day Entry. From Round 12, an Another day button offers the 3 days before today instead, and a log added to one can be changed for 2 hours (\[PRODUCT\]LOGOUT\_RITUAL, B-100, decided 12/29/2026). The time decides which buffs apply and whether the log came after a quest was picked. This applies everywhere activities are logged, Turn in included, except Missed Day Entry (B-083, decided 12/25/2026).  
> * The amount picks the version: when an activity's versions add up (versions\_differ\_by is AMOUNT), the player only enters the amount. The version is the heaviest one whose default amount they reached, and anything below the Light default is Light. For the gym (30, 45 and 60 minutes), 44 minutes is Light, 45 is Moderate and 60 is Heavy. The app asks which one was done only when the versions are different actions (KIND), such as golf's putting practice, driving range and full round. It lists them by name, with no tags, starts on the one the player logged last, and fills in the last amount logged for the one chosen (decided 12/26/2026). This applies everywhere activities are logged (decided 12/24/2026).  
> * Skipping is always allowed and costs nothing.

### **Repeat activities**

> * Activities already logged today, through a quest or earlier at logout, stay available in the logout log. The app shows what's already logged and the new total before the player confirms (for example, "You've logged 1 Gym workout today. Log another? Total today: 2"), so a repeat is always a deliberate second instance.  
> * Repeat logs still count toward the per-activity daily reward limit (2 rewarded logs per activity per day), so repeats can't be used to farm XP.  
> * Logs made at logout still count toward matching accepted quests, so a player who forgot to tick off a quest during the day doesn't lose progress.

### Log corrections

> * Tapping a log in today's list opens it for editing. The player can change its activity, its version (where the app asks for one), its amount or when it was done, or delete it. When the amount picks the version, changing the amount picks it again, and the edited log keeps its game date, and its time unless the player changes it (decided 12/14/2026, changing the time decided 12/25/2026). Logs from earlier days can't be changed, except that the day that just ended stays open for corrections until 3:00 AM (see \[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES).  
> * The server recalculates everything the log gave: character XP, skill XP, attribute points, the daily limits, quest progress and achievements.  
> * A correction never lowers the character level: removed character XP becomes XP owed. It can lower a skill's mastery, including taking a skill back to "not started", and the app warns before saving (decided 12/03/2026, see \[PROGRESSION\]CHARACTER\_AND\_MASTERY).  
> * Logs that counted toward a completed quest can be edited too, replacing the locked-log rule (decided 12/14/2026). The quest is undone only when, with the edited log, its progress no longer reaches the target: an edit that leaves it complete, or raises an amount, changes nothing for the quest, unless it changes a buff the quest was paid with (\[PROGRESSION\]BUFFS\_DEBUFFS). Moving a log to before the quest was picked takes it out of the quest. Undoing takes back the quest's XP (as XP owed if the level needed it) and its \+5 completion interest. If the quest's slot still shows an unpicked offer, that offer is cleared and the quest returns, active, with the progress it still has. If the player has already picked a new quest there, the new quest stays and the undone quest is closed. A quest for the same activity in a different slot doesn't stop it from returning (decided 12/24/2026). Either way it costs no interest and adds no rarity cap. An Elite quest returns with its time left and its rarity (decided 12/25/2026). A returned quest that's completed again pays its card's XP with the multiplier at that time (decided 12/15/2026).  
> * Achievements that an edit makes untrue are taken back, with their XP (as XP owed if the level needed it): a quest achievement when the completed-quest count drops below its target, a category's first-quest achievement when that category has no completed quest left, and a mastery achievement when the category's best mastery drops below its target. Earning one again unlocks it again, with its XP. Level achievements never change, because the level never drops (decided 12/15/2026, see \[PROGRESSION\]ACHIEVEMENT\_SYSTEM).  
> * Before saving, the app warns when the edit would lower a skill's mastery, undo a completed quest, lower what one paid or take back an achievement, and names what changes and the XP it takes back, for example "This will undo your walking quest and take back its 18 XP. Save anyway?" (decided 12/15/2026).  
> * Every correction is kept in the log's history: each field that changed (activity, version, amount or time, or the delete), the old and new values, when it changed, and any quest or achievement it undid (decided 12/15/2026). The history stays behind the scenes; the player doesn't see it.

### Sleep

> * The Sleep activity (HLT\_SLEEP) is retired (decided 12/15/2026): a night's sleep comes only from the morning check-in, which gives a buff and Sleep mastery XP (\[PROGRESSION\]SLEEP\_SYSTEM). Its rows stay in the catalog, marked inactive, so past logs keep their history. Water on waking (HLT\_MORNINGWATER) is retired the same way (decided 12/15/2026, B-057): a morning glass is logged as Water.  
> * Sleep and naps are never dealt as quests (decided 12/02/2026), and their quest\_types are empty in the catalog. Activities that support sleep, such as the wind-down routine, being in bed on time and morning light, can be dealt as quests (decided 12/15/2026).

## **Your Own Activities**

> * From Round 12, a player can create an activity the catalog doesn't have (B-088, decided 12/27/2026 and 12/28/2026). The player never sets XP, and only they see the activity.  
> * Close matches come first. The app asks "Is it one of these?" with activities whose names and search words match, then asks what kind of thing it is and lists what's there. It uses no AI (decided 12/27/2026).  
> * Copying: if nothing is quite right, the player names the activity, picks the one it's most like, and says whether it's easier, about the same or harder. The copy keeps that activity's category, attribute, unit, XP, buffs, safety note and longest allowed log. Only its skill can be changed, to another in the same category.  
> * Easier or harder: harder takes 25% off the amount each version needs, and easier adds 25%. Minutes round to the nearest 5, with halves rounded up, and other units to the nearest whole number. A run's 15, 30 and 60 minutes become 10, 25 and 45\. An hour of the harder copy then counts as a third more load, so it fills the day's limit and reaches Overtrained sooner. There's no separate rule for that. When rounding would make two versions the same, or take one to 0, that version keeps its normal amount: breathing's 3, 10 and 20 minutes become 3, 10 and 15 when harder, and 1, 2 and 3 meals stay as they are (decided 12/30/2026).  
> * Standard amounts: if it's like nothing in the catalog, the player picks any skill except Sleep. Light, Moderate and Heavy are 15, 30 and 60 minutes, with the XP every activity pays for those versions. It trains the attribute that most of the skill's activities train, and it gives no buffs. Its intensity scores are the average of the skill's activities, and its longest allowed log is 240 minutes (both decided 12/30/2026).  
> * Separate actions: when the closest activity has separate actions, such as golf's putting practice and full round, the new one uses standard amounts with that activity's skill, so there's no easier or harder.  
> * Daily limit: a copy shares the 2 rewarded logs a day of the activity it copies. All of a player's standard-amount activities for one skill share 2 rewarded logs a day.  
> * It can be created and logged from Level 1\. From Level 2, the player can create Standard quests from it for the usual flat 10 XP. It's never dealt as a Random card and never becomes an Elite quest.  
> * Its logs count toward streaks, achievements, attributes and the title like any others. They move only quests made for that activity, not quests for the one it copies.  
> * A player can have up to 10 at a time. Two can't share a name, and none can have the name of a catalog activity.  
> * Changes: the name can change at any time. A new match, skill or difficulty changes only later logs. Deleting one hides it, keeps its logs and their XP, and frees its place. An active quest for it is dropped, after a warning (decided 12/30/2026).  
> * Where they are: Settings has a list of the player's activities, where each can be renamed, changed or deleted (decided 12/30/2026).  
> * Fitness streak: a copy counts toward Forged Weekly\! when the activity it copies does. One with standard amounts counts when its skill is physical: any Fitness or Sports skill, plus Camping, Gardening and Paddling (decided 12/30/2026).  
> * Set during the R12.2 build (12/31/2026): names are up to 40 characters, and standard amounts have no safety note. Standard amounts for Fishing train Focus. Nothing can be most like Bedtime routine, whose only skill is Sleep.  
> * Its quests, as built in R12.2 (12/31/2026): they can be offered upgrades from Level 10, like skill cards. A copy of a nap can't be a quest, because naps never are. When the activity changes, its quest keeps its target and progress, unless it now counts in another unit or can't be a quest. Then the quest is dropped, after the same warning as for deleting.  
> * Unpicked cards, as built in R12.2 (12/31/2026): changing or deleting the activity takes away its unpicked cards, and a card the player changed into it goes back to what it was dealt as. If a log correction undoes a finished quest whose activity has been deleted, the quest closes instead of coming back.

## **Catalog Spreadsheet**

The catalog lives in a Google Sheet ([\[DATA\_SCHEMAS\]ACTIVITY\_CATALOG](https://docs.google.com/spreadsheets/d/1HUEAA8oDD_3N7X6Gc3XCCvXTz_58VUtIGKkcBciWClQ/edit)) with one row per activity version. Its main tabs are Activities (408 rows), Reference (reward values, rarity colors, attributes, specializations and skills) and Effects (buffs and debuffs). A seed script reads it and fills the Activity table. The spreadsheet is the source of truth for activities, the same way LIFE\_CATEGORIES is for categories.

| Column | Example | Notes |
| :---- | :---- | :---- |
| code | FIT\_GYM\_H | Unique per version and never changes once seeded. Category prefix, activity, then L, M or H. |
| activity\_group | FIT\_GYM | Links the three versions of one activity. |
| name | Weight training \- Heavy session | Shown in full only when an activity's versions are different actions. Everywhere else the player sees just the activity and the amount (B-084, decided 12/26/2026). Names start with the activity, so its versions sit together in the list, then a dash and words that fit each version: the amount for activities counted in units ("Push-ups \- 30 reps", "Water \- 2 cups"), a short description for time-based ones ("Run \- Easy jog", "Run \- Long run"), and the action for activities whose versions are different actions ("Golf \- Full round"). The intensity column keeps LIGHT, MODERATE and HEAVY behind the scenes, old names stay as aliases, and a log card shows the amount actually logged ("Run \- 42 min") (decided 12/14/2026, refined 12/15/2026). |
| intensity | HEAVY | LIGHT, MODERATE or HEAVY. Sets the rewards and which quest rarity uses this version. |
| category | FITNESS | Must match the SkillCategory enum. |
| specialization | Strength Training | Groups activities within a category. Shown even when the skill isn't in one of the player's skill slots. |
| primary\_skill | Strength | Must match a seeded Skill name. |
| unit | SESSIONS | MINUTES, HOURS, SESSIONS, COUNT, REPS, PAGES or CUPS (an 8 oz cup; CUPS replaced LITERS on 12/15/2026, B-057). |
| default\_amount | 1 | Pre-filled when logging, and the base quest target. |
| max\_amount\_per\_log | 2 | Server ceiling. |
| aliases | lifting; weights | Semicolon separated. Used by search. |
| effect\_rule | \[{"buff": "Energized"}\] | Optional buffs or debuffs. The rule format is explained on the Effects tab. |
| attribute | STR | STR, END, DEX, KNO, FOC, VIT or CHA. See [\[PROGRESSION\]ATTRIBUTES](https://docs.google.com/document/d/1I6-awI409J4xLpGyYjlLe0COdXKP2qAE7eC5zW1TDc0/edit). |
| character\_xp, skill\_xp, attribute\_points | 5, 20, 3 | Calculated from intensity using the Reference tab. |
| suggest\_from\_skill\_level | 10 | Calculated. The skill level at which this version starts being suggested. |
| quest\_rarity | Rare and Epic | Calculated. Which quest rarity uses this version. |
| default\_quick\_pick | FALSE | Shown to new players as a quick pick. |
| active | TRUE | Set to FALSE to retire a version without deleting history. |

**New columns (added and drafted 11/29/2026, under review):** quest\_types (STANDARD, ELITE or both), elite\_target ("1 session", "1 project" or a number of sessions, such as "3 sessions") and related\_activities (the activity groups an Elite quest upgrade can add, at least 2 for each). A session is done in one day, and a project adds up over the quest's 7 days, in any version. The 11 projects are Work writing, Portfolio project, Resume, Portfolio or profile, Reading notes, Homework, Songwriting, Painting, Woodworking, Knitting or crochet, and Gardening (decided 12/25/2026). 113 activities can be Elite quests, each in one version. versions\_differ\_by (added 11/30/2026) is set by hand for each activity group since 12/15/2026 (B-063): AMOUNT when the versions are the same action and add up (20 minutes at the gym is partial credit toward a heavy gym session), and KIND when each version is its own action (the driving range doesn't count toward a round of golf). It decides which versions of an activity count toward a quest. See \[PROGRESSION\]QUEST\_SYSTEM. safety\_note (added 12/15/2026, B-062) holds a short "listen to your body" line for activities with real physical risk, such as intense cardio, heavy lifting, swimming, paddling, climbing, the sauna and cold exposure. It shows on the quest card and on the log screen when the activity is picked, and after the player logs the activity a gentle take-care line follows: "Well done, adventurer. Rest up, drink some water and listen to your body." (decided 12/15/2026). random\_pool (added 12/24/2026) is EVERYONE or CHOSEN. EVERYONE activities can be dealt to any player. CHOSEN activities aren't dealt as Random or attribute cards until the player has chosen them once (see Choosing a Quest in \[PROGRESSION\]QUEST\_SYSTEM). The first list holds back 65 of the 134 active activities (decided 12/24/2026).

## **Data Model Changes**

To be applied to schema.prisma in a follow-up chunk.

> * **New model Activity:** code (unique), name, category, specialization, primary skill, unit, default amount, max amount per log, activity group, intensity (LIGHT, MODERATE or HEAVY), attribute, aliases, effect rule, default quick pick flag, active flag. Each activity stores its own specialization, because one skill can span two (Endurance is in Cardio, and in Outdoor Training for hiking and rucking). A skill shows the specialization most of its activities use; on a tie, the first listed (decided 12/01/2026, built as Activity.specialization).  
> * **New model ActivityLog:** user, activity, amount, log date (assigned by the server), source (QUEST or LOGOUT), linked user quest (optional), character XP and skill XP awarded. Indexed on user and log date.  
> * **Quest:** add activityId and targetAmount. Superseded on 11/29/2026 by a QuestObjective model, so a quest can have more than one activity (see \[PROGRESSION\]QUEST\_SYSTEM, Data Needed).  
> * **UserQuest:** add progressAmount.  
> * **XpSourceType:** add ACTIVITY\_LOG.  
> * **New enums:** ActivityUnit, Intensity, Attribute, ActivityLogSource. Buffs and debuffs are seeded into BuffDebuff from the catalog's Effects tab.

## **Roadmap Placement**

> * **Phase 1:** add the Activity table and seed the catalog from the spreadsheet. Build seed quests on activities.  
> * **Phase 3:** quest progress and completion create activity logs and award activity rewards alongside quest rewards.  
> * **Phase 4:** activity skill XP flows into the skills grid.  
> * **Phase 5:** logout log screen, and activity effect rules feeding the buff and debuff engine.

## **Open Decisions**

> * **Character attributes:** decided 11/23/2026. Seven attributes are defined in [\[PROGRESSION\]ATTRIBUTES](https://docs.google.com/document/d/1I6-awI409J4xLpGyYjlLe0COdXKP2qAE7eC5zW1TDc0/edit), and every activity is mapped to one.  
> * **Interest from logs:** on hold with interest scores (decided 12/27/2026). Logged activities count toward interest scores, including activities for skills that aren't in a slot (decided 11/22/2026). Points decided 11/24/2026: \+3 per log, and only the first log of each activity per day counts. Scores are kept on four tiers (category, specialization, skill and activity). See \[PROGRESSION\]ADAPTIVE\_QUESTING\_SYSTEM.  
> * **Skill XP values:** depend on the skill XP curve, which is still open.  
> * Mixed sessions (raised 11/30/2026): each activity trains one skill and one attribute, but a real gym visit can mix lifting and the treadmill, and sports agility training builds Strength, Dexterity and Endurance at once. Options after the MVP: split broad activities like the gym into what was actually done, or let one log credit several attributes and skills.

## **Change Log**

> * 11/22/2026: v0.1 created. Light version approved for MVP. 25 activities per category. Logged activities give marginal character XP, skill XP and buffs or debuffs, count toward active quests, and are never logged twice.  
> * 11/22/2026: Exploit cases moved to \[QA\]EXPLOIT\_AND\_ABUSE\_CHECKLIST, section 8 (Activity Logging).  
> * 11/22/2026: Repeat activities allowed, with the day's running total shown before confirming. Open decision on players who never log out moved to \[PRODUCT\]LOGOUT\_RITUAL as a post-MVP phase. Catalog spreadsheet created in 06\_Data\_Schemas.  
> * 11/22/2026: Added specializations between category and skill, and skill slots. Activities for skills not in a slot are logged but only shown down to their specialization. See [\[PROGRESSION\]LEVEL\_UNLOCKS](https://docs.google.com/document/d/1Z5hKXBQkyoPrQVQuSccUkf7Ey8o7pWos_XlCfXwHNgE/edit).  
> * 11/22/2026: Activities now come in Light, Moderate and Heavy versions (375 rows), mapped to quest rarity. Attributes, buffs and debuffs filled in for every version. Quest rarity colors and character XP multipliers confirmed. On 11/23/2026, attributes were finalized in [\[PROGRESSION\]ATTRIBUTES](https://docs.google.com/document/d/1I6-awI409J4xLpGyYjlLe0COdXKP2qAE7eC5zW1TDc0/edit) and remapped in the spreadsheet.  
> * 11/29/2026: v0.2. Daily and Weekly quests renamed Standard and Elite quests (see \[PROGRESSION\]QUEST\_SYSTEM), and Milestone quests moved to a later phase. The grey rarity is now Common. Elite quest upgrades add related activities. Activity XP now has diminishing returns from load pools. New catalog columns: quest\_types, elite\_target and related\_activities.  
> * 11/30/2026: Quest progress now adds up logs and can count other activities of the same skill (see \[PROGRESSION\]QUEST\_SYSTEM). versions\_differ\_by column added. Mixed sessions added to Open Decisions.  
> * 11/30/2026: Log corrections added: today's logs only, and logs behind a completed quest are locked. A night's sleep is recorded by the morning check-in, and sleep and naps are no longer quests.  
> * 12/03/2026: v0.3. Decisions from the vertical slice build: the 2 rewarded logs per day count all versions of an activity together; no Sleep skill activity is ever a quest; starter skills are 1 to 5 from any categories; quest cards fall back to other skills when slotted skills can't fill an offer; each activity stores its own specialization.  
> * 12/03/2026: Quick picks set to 8, open-quest activities first. Activities for unslotted skills show their real names. Corrections never lower the character level (XP owed) but can lower mastery.  
> * 12/12/2026: v0.4. Diminishing returns on log XP: each log pays the average of the bands its load covers, so splitting a session changes nothing. XP is rounded to whole numbers, and the daily limits apply after the reduction.  
> * 12/14/2026: v0.5. Log XP stays a flat amount per log, whatever its length. Splitting a session changes nothing about the reduction, but two short logs pay more XP than one long one, within the limit of 2 rewarded logs per activity and the 15 XP daily cap (decided 12/13/2026). Halves round up, so a Light log in the 10% band gives 0 character XP (decided 12/14/2026). Log corrections note that the day that just ended stays open until 3:00 AM. A log's XP is set when it's logged, and later logs never change it, but a correction or delete works the day's later logs out again. Activity names start with the activity ("Run \- Easy"), and log cards show attribute points and mastery-ups instead of XP (decided 12/14/2026).  
> * 12/15/2026: v0.6. Log corrections follow B-048: tapping a log edits its activity, version or amount, or deletes it, and the log keeps its original time (decided 12/14/2026). Logs behind a completed quest are no longer locked: an edit that leaves the quest short of its target undoes it, and the quest returns to its slot unless a new quest has been picked there. Achievements an edit makes untrue are taken back with their XP. The app warns first, and the history records every changed field and anything the edit undid (decided 12/15/2026).  
> * 12/15/2026: v0.7. Sleep-support activities can be quests; sleep and naps still can't. B-061 adds 9 Recovery activity groups and a Recovery skill, and moves stretching, yoga and foam rolling to Vitality; the rows are on the Recovery draft tab of the catalog sheet for review (decided 12/15/2026).  
> * 12/15/2026: v0.8. The B-061 rows are now on the Activities tab (402 rows, 134 activity groups, 39 skills with the new Recovery skill). New safety\_note column for activities with real physical risk, shown on the quest card, on the log screen and after logging (B-062, decided 12/15/2026).  
> * 12/15/2026: v0.9. New activity names: activity first, then words that fit the version, with amounts for unit-based activities; old names are now aliases (B-056). versions\_differ\_by is set by hand for every activity group (B-063). The sauna is its own activity, and Relax and unwind is time-based. The Sleep activity is retired; sleep comes from the morning check-in (decided 12/15/2026).  
> * 12/15/2026: v0.10. Water is counted in cups: Water \- 2, 4 and 6 cups. Water on waking is retired, and a morning glass is logged as Water (B-057, decided 12/15/2026).  
> * 12/24/2026: v0.11. Added Physical therapy. Search shows exact alias matches first, then name matches, then partial alias matches. About 1,000 aliases added across 133 activities. New random\_pool column: activities marked CHOSEN aren't dealt at random until the player has chosen them (decided 12/24/2026). Logs for unslotted skills earn mastery, shown once slotted (decided 12/22/2026).  
> * 12/24/2026: v0.12. For activities whose versions add up, the amount picks the version, so the player no longer chooses both (B-076, decided 12/24/2026).  
> * 12/24/2026: v0.13. Buffs and debuffs apply to log XP after diminishing returns and before the daily limits. An undone quest returns to its slot even when another quest for the same activity is active (decided 12/24/2026).  
> * 12/25/2026: v0.14. Food trim (B-082, decided 12/25/2026): Vegetables, Fruit, Protein, Whole grains and fiber, Cut sugar and Mindful eating are retired, and past logs and XP stay. Healthy eating loses its Snack version and becomes 1, 2 or 3 meals, so the amount picks the version.  
> * 12/25/2026: v0.15. Elite gaps closed (decided 12/25/2026). Wind-down, Bedtime, Morning light, Sauna, Alcohol-free, Caffeine cutoff, Herbal tea, Lunch break, Quiet rest, Rest day (two days in a row), Massage and Cold exposure are no longer Elite quests. Water can also add Herbal tea. 11 activities have "1 project" as their Elite target. An undone Elite quest returns with its time left and its rarity.  
> * 12/25/2026: v0.16. Every log has the time it was done, which starts at Now and can be changed while logging or afterward. It decides which buffs apply and whether a log came after a quest was picked (B-083, decided 12/25/2026).  
> * 12/26/2026: v0.17. Each activity shows once, with no Light, Moderate or Heavy tags (B-084), and the log form remembers the last amount (B-085). Home cooking is now 1, 2 or 3 meals, so the amount picks its version too. Its Elite quest stays at one meal on 4 days and moves to the 1 meal version (decided 12/26/2026).  
> * 12/27/2026: v0.18. Interest from logs is on hold with interest scores (decided 12/27/2026).  
> * 12/27/2026: v0.19. Added Boxing (B-087): Endurance, 15, 30 or 45 minutes, a step harder than running. The catalog has 411 rows, 387 of them active (decided 12/27/2026).  
> * 12/28/2026: v0.20. All identity titles are in Round 10 (decided 12/28/2026), and details from the R7.3b build.  
> * 12/28/2026: v0.21. Every activity has an icon from Round 11, one for each specialization plus nine single activities (B-058, decided 12/28/2026).  
> * 12/28/2026: v0.22. Added Your Own Activities, for Round 12 (B-088). Gym will be renamed Weight training in Round 12, and searching "gym" will still find it (B-089, decided 12/28/2026).  
> * 12/29/2026: v0.23. From Round 12, the log form can log for any of the 3 days before today (B-100, decided 12/29/2026).  
> * 12/29/2026: v0.24. Gym is renamed Weight training in the catalog sheet. Its codes stay FIT\_GYM, and "gym", "gym session", "gym workout" and the old names still find it (B-089).  
> * 12/30/2026: v0.25. The last rules of Your Own Activities are decided: the list in Settings, deleting one that's in a quest, standard amounts, and the fitness streak (B-088, decided 12/30/2026).  
> * 12/31/2026: v0.26. Your Own Activities is built in R12.2. Added the rounding rule and the details set during the build: names, quests, unpicked cards and standard amounts (B-088).