<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1FJ2BeCDF1CKOftV_rNfZ-6pzpuI7QQyPjRWXhayt89s/edit | Exported 2026-12-30 -->

# **Character Creation**

Version: 0.19  
**Status:** Draft  
Last Updated: 12/30/2026  
**Owner:** Travis  
**Related:** \[PRODUCT\]FEATURE\_SPECIFICATIONS (section 1), \[PROGRESSION\]ATTRIBUTES, \[PROGRESSION\]LEVEL\_UNLOCKS, \[PROGRESSION\]LIFE\_CATEGORIES, \[PRODUCT\]ACTIVITY\_CATALOG, \[PRODUCT\]LOGOUT\_RITUAL, \[PROGRESSION\]SLEEP\_SYSTEM, \[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES

## **Purpose**

Character creation is the player's first few minutes in Questing RL. It collects only what the game needs to start well: a name, an avatar, starter skills, and a few facts that keep training suggestions safe and realistic. It should feel like rolling a new character in an RPG, not like filling in a medical form.

## **Design Rules**

> * **Short.** About 2 to 3 minutes across 7 screens. One topic per screen.  
> * **Every question says why it's asked**, in one line under the question. For example: "Helps us pace your workouts." From R11.6, a longer reason sits behind a tap (B-096, decided 12/29/2026).  
> * **Personal details are optional** where the MVP can work without them. Sex and weight always offer "Prefer not to say".  
> * **Everything can be changed later** in settings. A changed answer applies from that day on and doesn't change past attribute credit (decided 12/12/2026).  
> * **Existing characters:** characters made before Round 5 see a one-time "Complete your character" card on the character sheet with screens 2 to 4\. It doesn't block play. Until it's answered, there's no age adjustment and the starting optimal load is 1 (decided 12/12/2026).  
> * **Describe, don't judge.** Questions ask what the player does now, never what kind of person they are (Attributes: Describe Actions, Not Personality).

## **Flow**

### **Screen 1: Name your character**

> * Character name (required). Up to 30 characters (decided 12/02/2026).  
> * Avatar, chosen from six full-body starters (required). An avatar has no gear yet, and its look changes at Levels 10, 20 and 30, alongside the titles. Comes in Round 11 with the new look (decided 12/28/2026).

### **Screen 2: About you**

> * Birth year (required). Players must be 18 or older. Only the year is asked, so a player who turns 18 during the current year is let in, going by the player's own date (decided 12/12/2026). Also used for the age adjustment in \[PROGRESSION\]ATTRIBUTES.  
> * Sex: Female, Male or Prefer not to say (optional). Not used for training load in the MVP; kept for planned hydration and nutrition targets.  
> * Weight in lb or kg (optional). Not used for training load in the MVP; kept for planned hydration and nutrition targets and bodyweight exercise defaults. The unit starts as lb or kg from the device's region and can be changed (decided 12/12/2026).

### **Screen 3: How active are you now?**

> * Strength training (gym, bodyweight, climbing): rarely or never, 1 to 2 times a week, or 3 or more times a week.  
> * Cardio (walking, running, cycling, swimming, sports): same three choices.  
> * "Do you have an injury or health condition that limits exercise?" Yes, No or Prefer not to say. A Yes shows a short note to check with a professional, and Heavy versions of physical activities can't be accepted as quests until the player changes the answer in settings. Asked from Round 5\. From the quest round, a Heavy physical card can still be dealt, but it's sealed with a gentle note (see Sealed cards in \[PROGRESSION\]QUEST\_SYSTEM, decided 12/24/2026). Quest upgrades never need a sealed version: from Round 7, an upgrade that would is offered at the highest rarity the player can do, so a Rare gym quest is offered as Uncommon (decided 12/25/2026).

The two frequency answers set the starting optimal load for Strength and Endurance (see Personal Adjustments in \[PROGRESSION\]ATTRIBUTES), so a player who already trains isn't told their usual workout is overtraining. Every attribute still starts at level 1\.

### **Screen 4: What are you into?**

> * The player picks 1 to 3 interests. Interests are the catalog's specializations (Strength Training, Music, Reading and so on), shown as chips grouped under the five life categories, so the player sees how the categories are organized.  
> * Each pick gives that specialization a starting interest score, so early quest suggestions lean toward it: \+30 at the specialization and category tiers (see \[PROGRESSION\]ADAPTIVE\_QUESTING\_SYSTEM). Interest scores are on hold (decided 12/27/2026), so the picks are saved and only pre-fill the starter skills.  
> * Picks pre-fill the starter skills on the next screen. An interest with one skill pre-fills that skill. An interest with several skills (Music, Art & Crafts, Outdoors, Sports, Games) only suggests them, and the player taps the ones they do (decided 12/12/2026).

### **Screen 5: Choose your starter skills**

> * The player picks 1 to 5 starter skills from any categories (the Level 1 skill slots in \[PROGRESSION\]LEVEL\_UNLOCKS). Slots left empty stay open, and the character sheet invites the player to fill them whenever they're ready (decided 12/02/2026).  
> * After the vertical slice, picks are pre-filled from the interests on Screen 4\. In the vertical slice, nothing is pre-filled (decided 12/02/2026).  
> * Two ways to choose: search by activity ("rock climbing" finds Climbing; the search matches activity names, aliases, skill names and specializations), or open a category and browse all its skills. The same picker fills an empty slot later (decided 12/02/2026).  
> * Swaps made in the first 7 days don't start the 14-day swap timer, so a new player can fix a starter pick that doesn't fit.

### **Screen 6: Your day**

> * Time zone, detected from the device and shown as text, not a picker (required). Days, streaks and the daily fresh quests question use it. It follows the device at every visit, so a change applies straight away and there's nothing to set in settings (\[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES).  
> * Sleep schedule: usual bedtime and wake time (required), for example 11:00 PM and 8:00 AM. It's a standing target, not logged each night, and can be changed in settings. It doesn't move the game day, which runs from midnight to midnight (\[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES). It does nothing until the mobile app, where it drives the logout prompt and the login reminder (\[PROGRESSION\]SLEEP\_SYSTEM, decided 12/27/2026).

### **Screen 7: Your character**

> * The character sheet appears for the first time: name, avatar, Level 1, the attributes at 1, the starter skills and the first unlock to look forward to ("Level 2: Status effects"). The sheet is split into tabs: Character, Quest log, Skills and Achievements. Avatar, attributes, buffs and debuffs appear only once those systems are built, with no placeholders (decided 12/02/2026).  
> * The first quest offer is dealt for the Standard quest slot (3 cards), from the player's starter skills first. Weighting it toward the interests picked on Screen 4 is on hold with interest scores (decided 12/27/2026).

## **What Each Answer Is Used For**

| Field | Required | Used for | Phase |
| :---- | :---- | :---- | :---- |
| Character name, avatar | Yes | Character sheet and identity | MVP |
| Birth year | Yes | Age adjustment to optimal load and the Overtrained threshold | MVP |
| Sex | No | Planned hydration and nutrition targets | Collected in MVP, used later |
| Weight | No | Planned hydration and nutrition targets, bodyweight exercise defaults | Collected in MVP, used later |
| Strength and cardio frequency | Yes | Starting optimal load for Strength and Endurance | MVP |
| Exercise limitation | No | Seals Heavy physical quest cards and shows a safety note | MVP |
| Interests (1 to 3\) | Yes | Starting interest scores and pre-filled starter skills | MVP |
| Starter skills (1 to 5\) | Yes | Level 1 skill slots | MVP |
| Time zone | Yes | Day boundaries for streaks, the daily fresh quests question and logs | MVP |
| Sleep schedule (bedtime and wake time) | Yes | The logout prompt and login reminder | With the mobile app |

## **Privacy**

> * Age, sex, weight and the exercise limitation answer are personal health-related data. Store only what is listed above, explain each use on screen, and never show these values to other players.  
> * The player can view, change or delete these answers in settings. Deleting an optional answer turns off what depends on it.

## **Data Needed**

> * User: birthYear, sex (FEMALE, MALE, UNSPECIFIED, nullable), weightKg (nullable, converted from lb when entered in lb), strengthFrequency and cardioFrequency (RARELY, ONE\_TO\_TWO, THREE\_PLUS), exerciseLimitation (YES, NO, UNSPECIFIED), timeZone, bedtime and wakeTime (times of day), avatarId.  
> * InterestScore rows seeded for the 1 to 3 picked specializations.  
> * UserSkill rows for the starter skills (1 to 5), plus the date each slot was last swapped.  
> * Character name: up to 30 characters (decided 12/02/2026).

## **Open Decisions**

> * **Minimum age:** decided 11/24/2026. Players must be 18 or older. Screen 2 checks the birth year, and account creation stops with a short message for anyone under 18\.  
> * **Starting interest score:** decided 11/24/2026. \+30 per picked interest.  
> * **Default units:** decided 12/12/2026. lb or kg from the device's region, and the player can change it.  
> * **Avatar set:** decided 12/28/2026. Six full-body starters with no gear, whose look changes at Levels 10, 20 and 30\. The player can switch at any time in Settings, for free, and characters made before avatars pick one at their next visit. The art is approved (\[ART\]VISUAL\_DIRECTION). In Round 13, with the black book look, the set starts over with three hooded avatars that show no face or skin: the Guard, the Scout and the Scholar. Every existing character picks one of the three at its next visit, and their looks still change at Levels 10, 20 and 30 (B-102, decided 12/30/2026).  
> * **Exercise limitation question:** decided 12/12/2026. Asked from Round 5 with its safety note. Changed 12/24/2026: Heavy physical quest cards are sealed from the quest round, instead of being held back from Round 7\.  
> * Most common starter skill: resolved 12/03/2026. Starter skills are no longer one per category, so no category needs a default.

## **Change Log**

> * 11/24/2026: v0.1 created. Seven-screen intake: name and avatar, birth year, optional sex and weight, training frequency and exercise limitation, 1 to 3 interests by category, five starter skills, time zone and optional bedtime. Minimum age set to 18\.  
> * 11/29/2026: v0.2. Screen 7 now deals the first quest offer (3 cards) for the single Standard quest slot. The time zone now sets the new-day quest choice, since quests no longer reset daily.  
> * 11/30/2026: v0.3. Screen 6 now asks for a sleep schedule (bedtime and wake time). It's required because it sets when the game day changes. Time zone changes take effect at the next day change.  
> * 12/02/2026: v0.4. Character names are capped at 30 characters. In the vertical slice, no starter skill is pre-filled (interests aren't in the slice). Added the open decision on how the most common starter skill is chosen.  
> * 12/03/2026: v0.5. Starter skills are 1 to 5 from any categories, with empty slots filled later. The skill picker searches by activity or browses by category. The character sheet has four tabs.  
> * 12/12/2026: v0.6. Round 5 decisions: characters made before Round 5 get a one-time Complete your character card, a changed answer applies from that day on, the weight unit follows the device's region, and the exercise limitation question stays, with its effect on Heavy versions from Round 7\. Interest picks are saved until interest scores arrive in Round 8\. Screen 6 matches Round 4: the time zone follows the device, and the sleep schedule doesn't move the day.  
> * 12/14/2026: v0.7. Screen 2 asks only the birth year, so a player who turns 18 this year is let in. On Screens 4 and 5, an interest with one skill pre-fills it, and an interest with several skills only suggests them (decided 12/12/2026).  
> * 12/24/2026: v0.8. The time zone entries name the daily fresh quests question, which replaces the new-day quest choice (decided 12/23/2026).  
> * 12/24/2026: v0.9. With an exercise limitation, Heavy physical quest cards are dealt but sealed, starting in the quest round (decided 12/24/2026).  
> * 12/25/2026: v0.10. With an exercise limitation, a quest upgrade that needs a sealed version is offered at the highest rarity the player can do (decided 12/25/2026).  
> * 12/27/2026: v0.11. Interest scores are on hold, so interests only pre-fill the starter skills (decided 12/27/2026).  
> * 12/27/2026: v0.12. The logout prompt and login reminder wait for the mobile app (decided 12/27/2026).  
> * 12/27/2026: v0.13. Automatic logout no longer uses bedtime, so the sleep schedule does nothing until the mobile app (decided 12/27/2026).  
> * 12/28/2026: v0.14. Avatars move to Round 11, with the design system (decided 12/28/2026).  
> * 12/28/2026: v0.15. Six full-body starter avatars with no gear, and their look changes at Levels 10, 20 and 30 (decided 12/28/2026).  
> * 12/28/2026: v0.16. Avatars can be switched at any time in Settings, for free, and existing characters pick one at their next visit (decided 12/28/2026).  
> * 12/29/2026: v0.17. Shorter reasons under each question, with longer ones behind a tap (B-096, decided 12/29/2026).  
> * 12/30/2026: v0.18. The black book look, in a later round, starts over with three hooded avatars (B-102, decided 12/30/2026).  
> * 12/30/2026: v0.19. The three avatars come in Round 13, and every existing character picks one at its next visit (B-102, decided 12/30/2026).