<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1GCwpnYRST27rQnkTV7S9xrTnmGoMF2R6ZooRKnE1AHI/edit | Exported 2026-12-05 -->

**Questing RL Achievement System**  
**Version:** 0.4  
**Status:** Draft  
**Last Updated:** 12/05/2026  
**Owner:** Travis  
**Related:** \[PROGRESSION\]STREAK\_SYSTEM, \[PROGRESSION\]XP\_TABLES, \[PROGRESSION\]QUEST\_SYSTEM, \[PROGRESSION\]CHARACTER\_AND\_MASTERY, \[PROGRESSION\]LIFE\_CATEGORIES

## **Purpose**

Achievements serve as permanent records of a user's growth and accomplishments.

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

* The server checks achievements after every log action, quest completion and level-up, and when streak days are judged at the day change. Each achievement unlocks once per character.  
* An achievement's XP is added in the same step as whatever unlocked it, before the level-up check (\[PROGRESSION\]XP\_TABLES).  
* Achievements are permanent (decided 12/04/2026). Nothing takes one back, not even a same-day log correction that lowers the mastery that earned it.  
* When the R3 achievements go live, each character gets every achievement it already qualifies for, with its XP (decided 12/04/2026). These show together in one moment instead of one after another.  
* Hidden achievements stay out of sight until they're earned.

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

Decided 12/04/2026. The Achievements tab:

* Shows only achievements with progress started, so a new player doesn't face a wall of locked goals. For example, the quest achievements appear once the first quest is completed. Hidden achievements appear only once earned.  
* Sorts them by how much progress is done, closest to finished first.  
* Shows progress as a fill bar, like the XP bar. Hovering over the bar, or tapping it on a phone, shows the numbers, for example "7/10".  
* Measures progress in each achievement's own terms (decided 12/05/2026). Level achievements fill by character level toward their target, for example Level 7 shows 7/10 toward Adventurer. Every character starts at Level 1, so level achievements show from Level 2\. Mastery achievements fill by mastery level toward their target, using the category's best skill: mastery 13 shows 13/25 toward Battle-Hardened and 13/50 toward Titan. Streak and quest achievements count days and quests.  
* Gives each kind of bar its own color (level, mastery, streak and quests), so it's clear what each one tracks. The colors come from the shared theme (decided 12/05/2026).  
* Follows the current streak for streak achievements, so their bars empty when a streak ends.  
* Lists earned achievements separately, newest first, with the date earned.

# **Later Rounds**

Kept for when the systems they need exist. Their names and conditions get settled in that round.

* **Hydrated and Well Rested**: R6, with buffs and the sleep system. Both need new names, because a buff and a named streak already use them.  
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
* **CharacterAchievement**: no change. It already records each unlock once, with its date.  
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