<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1GCwpnYRST27rQnkTV7S9xrTnmGoMF2R6ZooRKnE1AHI/edit | Exported 2026-12-31 -->

**Questing RL Achievement System**  
**Version: 0.13**  
**Status:** Draft  
**Last Updated: 12/31/2026**  
**Owner:** Travis  
**Related:** \[PROGRESSION\]STREAK\_SYSTEM, \[PROGRESSION\]XP\_TABLES, \[PROGRESSION\]QUEST\_SYSTEM, \[PROGRESSION\]CHARACTER\_AND\_MASTERY, \[PROGRESSION\]LIFE\_CATEGORIES

## **Purpose**

Achievements serve as records of a user's growth and accomplishments.

Unlike XP, which is continuously earned and spent toward progression, achievements represent meaningful milestones on the user's journey.

Achievements should celebrate consistency, personal growth, exploration, and mastery.

Achievements are meant to reinforce the core philosophy of Questing RL:

> Grind your days on what matters.

---

# **Design Principles**

Achievements should:

* Reward meaningful progress.  
* Encourage consistency over intensity.  
* Celebrate real-life accomplishments.  
* Feel aspirational.  
* Reinforce long-term engagement.  
* Be memorable and emotionally satisfying.

Achievements should avoid:

* Excessive repetition.  
* Meaningless grinding.  
* Arbitrary requirements.  
* Punishing failure.

---

# **How Achievements Work**

* The server checks achievements after every log action, quest completion and level-up, and when streak days are judged at the day change. A character holds each achievement at most once.  
* An achievement's XP is added in the same step as whatever unlocked it, before the level-up check (\[PROGRESSION\]XP\_TABLES).  
* Achievements stay earned unless a log correction makes them untrue (decided 12/15/2026, replacing the permanent rule of 12/04/2026). An edit or delete that drops the completed-quest count below a quest achievement's target, leaves a category with no completed quest, or lowers the category's best mastery below a mastery achievement's target takes that achievement back, with its XP (as XP owed if the level needed it). The app warns before saving (\[PRODUCT\]ACTIVITY\_CATALOG, Log corrections). Earning it again later unlocks it again, with its XP, its moment and a new date. Level achievements never revert, because the character level never drops, and a correction on the day itself can't reach a streak achievement, because a day is judged only after its corrections close at 3:00 AM. From Round 12, changing or deleting a log that was added to an earlier day can: it takes back a streak achievement the streak no longer supports, with its XP, after a warning (B-100, decided 12/29/2026). Only log corrections take achievements back. One earned through a sleep rating stays if the rating is lowered later (decided 12/25/2026). Whether mastery decay (after the MVP) can take one back is still open.  
* When the R3 achievements go live, each character gets every achievement it already qualifies for, with its XP (decided 12/04/2026). These show together in one moment instead of one after another.  
* Hidden achievements stay out of sight until they're earned.  
* Streak achievements are earned by the personal best, not only the current count, in the backfill and every later check (decided 12/07/2026).  
* Comeback Story: a streak has ended only if it had at least 1 day, so a missed day with no streak running doesn't count (decided 12/07/2026).  
* Mastery achievements use the highest mastery of any skill in the category, even a skill that has since left its slot. A skill that has never been slotted doesn't count until it is (decided 12/07/2026, updated 12/22/2026). From Level 13, mastery can fade, but that never takes an achievement back or pays it twice (decided 12/28/2026).

# **Achievements in the MVP**

Decided 12/04/2026 and built in R3 (\[ROADMAP\]MVP\_PHASE\_2), except Challenge Accepted, which is already in the app.

## **Character Progression**

Awarded for reaching the major levels. These give no XP: the level-up is the reward, and XP past the level cap of 30 would be wasted.

### **Adventurer**

Reach Level 10\.

### **Seasoned Hero**

Reach Level 20\.

### **Living Legend**

Reach Level 30, the level cap.

## **Daily Consistency**

Awarded for the main daily streak (\[PROGRESSION\]STREAK\_SYSTEM). They use the streak count, so days covered by Ilyra's Grace don't add to it.

### **Showing Up**

Reach a 3-day streak. 25 XP.

### **Building Momentum**

Reach a 7-day streak. 100 XP.

### **Relentless**

Reach a 30-day streak. 500 XP.

### **Iron Will**

Reach a 100-day streak. 1,000 XP.

### **Unbreakable**

Reach a 365-day streak. 2,500 XP.

### **Comeback Story (hidden)**

After a streak ends, build a new 30-day streak. 250 XP.

## **Quest Completion**

Awarded for completed quests of any type.

### **Challenge Accepted**

Complete your first quest. 50 XP.

### **Bounty Hunter**

Complete 10 quests. 50 XP.

### **Veteran Adventurer**

Complete 100 quests. 250 XP.

### **World Walker**

Complete 1,000 quests. 1,000 XP.

### **Two Roads**

Complete one quest just as it was dealt and one you modified. 50 XP.

## **Categories**

The same four achievements in each life category (\[PROGRESSION\]LIFE\_CATEGORIES): the first quest completed in the category (25 XP), then mastery 10 (100 XP), 25 (250 XP) and 50 (500 XP) in any skill of that category.

### **Fitness**

* **Trailhead**: complete your first Fitness quest. 25 XP.  
* **Stronger Than Yesterday**: reach mastery 10 in a Fitness skill. 100 XP.  
* **Battle-Hardened**: reach mastery 25 in a Fitness skill. 250 XP.  
* **Titan**: reach mastery 50 in a Fitness skill. 500 XP.

### **Health**

* **Sanctuary Found**: complete your first Health quest. 25 XP.  
* **Steady Vessel**: reach mastery 10 in a Health skill. 100 XP.  
* **Deep Roots**: reach mastery 25 in a Health skill. 250 XP.  
* **Evergreen**: reach mastery 50 in a Health skill. 500 XP.

### **Career**

* **Ambitious**: complete your first Career quest. 25 XP.  
* **Climbing the Ladder**: reach mastery 10 in a Career skill. 100 XP.  
* **Trusted Hand**: reach mastery 25 in a Career skill. 250 XP.  
* **Master Craftsman**: reach mastery 50 in a Career skill. 500 XP.

### **Education**

* **Student**: complete your first Education quest. 25 XP.  
* **Scholar**: reach mastery 10 in an Education skill. 100 XP.  
* **Sage**: reach mastery 25 in an Education skill. 250 XP.  
* **Archmage**: reach mastery 50 in an Education skill. 500 XP.

### **Hobbies**

* **Curious Explorer**: complete your first Hobbies quest. 25 XP.  
* **Dedicated Practitioner**: reach mastery 10 in a Hobbies skill. 100 XP.  
* **Passion Pursued**: reach mastery 25 in a Hobbies skill. 250 XP.  
* **Master of the Craft**: reach mastery 50 in a Hobbies skill. 500 XP.

# **Display**

Decided 12/04/2026, made minimal 12/07/2026. The Achievements tab:

* Shows two short lists: the last 3 achievements earned, newest first with the date earned, and under them the 3 started achievements closest to finished. A "See all" link opens the full list: every started achievement, closest to finished first, then every earned one, newest first.  
* The started achievements are greyed out with a slim fill bar, so they read differently from earned ones and from the quest log. Each shows only its title and bar; tapping it shows its description, its XP and the numbers, for example "7/10".  
* An achievement counts as started once its own measure is above zero (decided 12/07/2026): level achievements from Level 2, and a streak achievement once any streak day has been marked, so it stays, with an empty bar, after a streak ends. Category first-quest achievements are all or nothing, so they appear only once earned, and hidden achievements appear only once earned. A new player doesn't face a wall of locked goals.  
* Measures progress in each achievement's own terms (decided 12/05/2026). Level achievements fill by character level toward their target, for example Level 7 shows 7/10 toward Adventurer. Every character starts at Level 1, so level achievements show from Level 2\. Mastery achievements fill by mastery level toward their target, using the category's best skill: mastery 13 shows 13/25 toward Battle-Hardened and 13/50 toward Titan. Streak and quest achievements count days and quests.  
* Gives each kind of bar its own color (level, mastery, streak and quests), so it's clear what each one tracks. The colors come from the shared theme (decided 12/05/2026). On the greyed-out achievements the colors are muted.  
* Follows the current streak for streak achievements, so their bars empty when a streak ends.  
* From Round 13, shows a red wax seal on each earned achievement, and opens the guild hall, whose shelf holds the 7 newest achievements (B-095, decided 12/30/2026).  
* In the hall, each achievement stands as a bronze trophy for its kind, with its name under it (B-095, decided 12/31/2026): a cup for levels, a flame for streaks, a scroll for quests, a signpost for Two Roads, a shield for Fitness, a tree for Health, an anvil for Career, a book for Education and a lute for Hobbies. The newest stands on the mantel.

# **Later Rounds**

Kept for when the systems they need exist. Their names and conditions get settled in that round.

* **Hydrated and Well Rested**: a round after R6, still to be chosen (decided 12/24/2026). Both need new names, because a buff and a named streak already use them.  
* **Endurance Tested and Lifelong Learner**: need log counts by specialization or category (100 cardio sessions, 1,000 learning activities).  
* **Semester Conquered, Transformation, The Long Road and Hero's Journey**: post-MVP, with milestone and custom quests.

# **Dropped**

Removed 12/04/2026:

* **First Steps**: the first quest always reaches Level 2, so it would always unlock together with Challenge Accepted.  
* **Early Bird and Night Watch**: they reward the time of day the player plays, and Night Watch pushes toward late nights.  
* **Against the Odds**: the game has no failed days. Comeback Story covers coming back.  
* **Professional**: the app can't check a certification. It fits a milestone quest later.  
* **10,000 quests**: out of reach at 2 to 4 quests a day. The quest achievements stop at 1,000, and Getting Things Done was renamed because it sounds like productivity software.

The old Health & Fitness, Knowledge & Education, Career Growth and Hobby Mastery groups are replaced by the Categories set, which keeps their names where they fit.

# **Data Needed**

* **Achievement (catalog)**: add kind (CHARACTER\_LEVEL, STREAK, STREAK\_COMEBACK, QUESTS\_COMPLETED, CATEGORY\_FIRST\_QUEST or CATEGORY\_MASTERY), target, category (for the category kinds), hidden and sort order. code, title, description and xpReward already exist.  
* **CharacterAchievement**: records each unlock with its date. A taken-back achievement is no longer held, and an XpLog entry takes back its XP; earning it again adds it again (decided 12/15/2026).  
* **Comeback Story**: needs to know that a streak ended before. The streak history (StreakPeriod) from R2 shows it.

# **Future Achievement Features**

* Achievement rarity tiers  
* Achievement points  
* Achievement collections  
* Cosmetic rewards  
* Achievement titles  
* Achievement badges  
* Seasonal achievements

---

## **Achievement Naming Philosophy**

Achievement names should feel like:

* World of Warcraft achievements  
* RPG accomplishments  
* Heroic milestones

Achievement names should avoid sounding like productivity software.

Prefer:

✅ "Iron Will"

✅ "Seasoned Hero"

✅ "Comeback Story"

✅ "Master Craftsman"

Avoid:

❌ "Completed 100 Tasks"

❌ "Daily Habit Maintained"

❌ "Productivity Champion"

The player should feel like they are building a legendary character through real-world actions, not earning badges in a task manager.

# **Change Log**

* 11/16/2026: v0.1 created. First draft of the achievement list.  
* 12/04/2026: v0.2. R3 list decided: 33 achievements for character level, the main streak, quests and the five life categories, with XP. Existing characters get the achievements they already qualify for, with XP, when R3 goes live. Achievements are permanent. The Achievements tab shows only started achievements, sorted by progress, with fill bars. Some draft achievements moved to later rounds and five were dropped.  
* 12/05/2026: v0.3. Level achievements use an XP bar toward the level, starting empty at 0 XP. Mastery achievements fill by mastery level toward their target (13/50). Each kind of bar gets its own color.  
* 12/05/2026: v0.4. Level achievements no longer use an XP bar. They fill by character level toward their target (7/10), the same way mastery does, and show from Level 2\.  
* 12/07/2026: v0.5. How Achievements Work: streak achievements are earned by the personal best, Comeback Story needs a streak of at least 1 day to have ended, and mastery achievements count skills that have left their slot. Display made minimal: the last 3 earned and the 3 closest to finished, greyed out, with a See all link. What counts as started is written down.  
* 12/15/2026: v0.6. Achievements are no longer permanent: a log correction that makes one untrue takes it back with its XP, after a warning, and earning it again unlocks it again (decided 12/15/2026). Level achievements never revert, and corrections can't reach streak achievements.  
* 12/24/2026: v0.7. Added Two Roads (decided 12/24/2026). Mastery achievements leave out skills that have never been slotted (decided 12/22/2026).  
* 12/24/2026: v0.8. The Hydrated and Well Rested achievements move from Round 6 to a later round (decided 12/24/2026).  
* 12/25/2026: v0.9. An achievement earned through a sleep rating stays if the rating is lowered (decided 12/25/2026).  
* 12/28/2026: v0.10. Fading never takes an achievement back. The Achievements tab keeps the level recaps from Levels 10 and 20 (\[PROGRESSION\]LEVEL\_UNLOCKS, decided 12/28/2026).  
* 12/29/2026: v0.11. From Round 12, changing or deleting a log added to an earlier day can take back a streak achievement, after a warning (B-100, decided 12/29/2026).  
* 12/30/2026: v0.12. From Round 13, earned achievements carry a wax seal, and the hall's shelf holds the 7 newest (B-095, decided 12/30/2026).  
* 12/31/2026: v0.13. Each kind of achievement has its own trophy in the hall (B-095, decided 12/31/2026).