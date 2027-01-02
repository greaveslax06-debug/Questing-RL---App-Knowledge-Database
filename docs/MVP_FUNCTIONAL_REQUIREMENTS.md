<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1xyFLyqOrQLFjnQY3kZw6oMOtzJZBVENKh5K-u1Ehb-s/edit | Exported 2027-01-02 -->

# **MVP Functional Requirements**

Version: 0.31  
Status: Draft  
Last Updated: 01/02/2027  
Owner: Travis

## **Purpose**

This document defines the functional requirements for the Questing RL Minimum Viable Product (MVP).

Requirements describe behaviors the system must perform and provide a foundation for implementation, testing, and future development.

---

# **1\. User Account Requirements**

### **REQ-ACCOUNT-001**

The system shall allow users to create an account by signing in with Google (decided 11/30/2026). The system stores no passwords.

### **REQ-ACCOUNT-002**

The system shall allow users to log in and log out.

### **REQ-ACCOUNT-003**

The system shall persist all user progression data between sessions.

### **REQ-ACCOUNT-004**

The system shall load a user's most recent progression state upon login.

---

# **2\. Character System Requirements**

### **REQ-CHAR-001**

The system shall provide each user with a character profile.

### **REQ-CHAR-002**

The character profile shall display:

* Current level  
* Total XP  
* Active buffs  
* Active debuffs  
* Recent achievements

### **REQ-CHAR-003**

The character profile shall display progression toward the next level.

### **REQ-CHAR-004**

Each character shall have an avatar chosen from six starters. The user shall be able to switch it at any time, for free. Its look shall change at Levels 10, 20 and 30, and shall have no effect on gameplay (decided 12/28/2026). From Round 13, there shall be three avatars instead of six, with no face or skin showing, and each existing character shall pick one of them at its next visit (decided 12/30/2026).

---

# **3\. Skill System Requirements**

### **REQ-SKILL-001**

The system shall track XP independently for each skill.

### **REQ-SKILL-002**

The system shall support multiple skill categories.

The MVP categories are:

* Fitness  
* Health  
* Career  
* Education  
* Hobbies

Category definitions and boundary rules: [\[PROGRESSION\]LIFE\_CATEGORIES](https://docs.google.com/document/d/1AC7Nae9V7kfda9tO11huJlTXp0wDXNgZJacl13mJzYo/edit).

### **REQ-SKILL-003**

Each skill shall have its own level.

### **REQ-SKILL-004**

The system shall maintain cumulative XP for each skill.

### **REQ-SKILL-005**

The system shall display current skill level.

### **REQ-SKILL-006**

The system shall display XP required for the next skill level.

### **REQ-SKILL-007**

Skill levels shall update automatically when XP thresholds are reached.

### **REQ-SKILL-008**

A skill shall reach Level 1 with its first log, shown once the skill is in a skill slot. Later skill levels shall follow the skill XP curve in \[PROGRESSION\]XP\_TABLES.  
---

# **4\. XP Requirements**

### **REQ-XP-001**

The system shall award XP upon quest completion.

### **REQ-XP-002**

The system shall display XP gains immediately following quest completion.

### **REQ-XP-003**

XP values shall be defined by the XP Table.

### **REQ-XP-004**

The system shall support XP rewards at both the character level and skill level.

### **REQ-XP-005**

The system shall prevent duplicate XP rewards for the same quest completion event.

---

# **5\. Quest System Requirements**

### **REQ-QUEST-001**

The system shall deal quest cards whenever a quest slot is empty, as defined in \[PROGRESSION\]QUEST\_SYSTEM. On a new game day, the system shall ask the user once whether to replace open quest cards from an earlier day, if there are any.

### **REQ-QUEST-002**

The system shall support:

* Standard quests  
* Elite quests

Milestone quests are a later phase and are not part of the MVP. From Level 10, the system shall offer quest upgrades (Uncommon, Rare, Epic) on top of these types, using the odds, rules and rewards in the unlock schedule. An upgrade offer shall be answered as part of accepting the quest, before the quest starts (decided 12/26/2026), and shall step down to the highest rarity allowed by the slot's cap after a drop and by the user's exercise limitation. Modified quests get no upgrade (decided 12/25/2026). See [\[PROGRESSION\]LEVEL\_UNLOCKS](https://docs.google.com/document/d/1Z5hKXBQkyoPrQVQuSccUkf7Ey8o7pWos_XlCfXwHNgE/edit).

### **REQ-QUEST-003**

The system shall let users pick one quest card from each offer and, from Level 2, modify a card's activity and target before picking it. The target shall decide the version, except for activities whose versions are different actions, where the user picks the action (decided 12/26/2026). A card changed to another category shall show a line from that category's mentor. A target shall not go above the activity's maximum amount per log. On an Elite card, only the activity can be changed, and the version and target come from the catalog (decided 12/25/2026). An activity shall be in only one active quest at a time, apart from the related activities an Elite upgrade adds and a quest that returns after a log edit undoes it.

### **REQ-QUEST-004**

The system shall let users reroll quest cards 3 times per game day in each open slot.

### **REQ-QUEST-005**

The system shall track quest completion status.

### **REQ-QUEST-006**

Completed quests shall provide defined rewards.

### **REQ-QUEST-007**

Quest rewards may include:

* XP  
* Buffs  
* Achievement progress

### **REQ-QUEST-008**

The system shall maintain a quest log.

### **REQ-QUEST-009**

The quest log shall display:

* Active quests  
* Completed quests  
* Reward information  
* Total number of quests completed, also shown on the character sheet

### **REQ-QUEST-010**

Each quest shall stay in its slot until it is completed, dropped or swapped. Elite quests shall expire, with no penalty, when the 7th game day after the pick closes (decided 12/25/2026). If the user can still finish that day (REQ-LOG-003), the quest shall wait until it's finished or until midnight (decided 12/27/2026).

### **REQ-QUEST-011**

When a Standard quest has made no progress for 3 game days (7 for Rare and Epic quests), the system shall ask the user to keep or swap it, without blocking play. Keeping starts the days again, swapping works like a drop, and Elite quests never go stale (decided 12/14/2026). Rules: \[PROGRESSION\]QUEST\_SYSTEM (Stale quests).

### **REQ-QUEST-012**

When a quest is completed, the system shall deal a new quest offer for that slot. For an Elite slot, it shall do so 3 game days after the completion (decided 12/25/2026).

### **REQ-QUEST-013**

The system shall save each quest offer on the server, so closing and reopening the app shows the same cards and rerolls left.

### **REQ-QUEST-014**

The system shall reduce Standard quest XP and activity XP by load pool fill, as defined in \[PROGRESSION\]QUEST\_SYSTEM. Elite quests shall always pay in full (decided 12/25/2026).

### **REQ-QUEST-015**

The system shall not deal Standard quest cards for a load pool that has reached its optimal load for the day. This applies to Random cards, not to modified cards or to offers from an attribute or a skill.

### **REQ-QUEST-016**

The system shall count logs toward quest objectives as defined in Quest Progress in \[PROGRESSION\]QUEST\_SYSTEM: logs add up, only activities done after the pick count, other activities count only when they share the skill and time unit and are at least as intense, and an Elite quest counts at most one session per day. An Elite project adds up across days, in any version of its activity (decided 12/25/2026).

### **REQ-QUEST-017**

From Level 2, the system shall let users create a quest from an attribute or a skill, with cards drawn from its activities. Those cards shall stay from day to day until they're used or replaced. When a Standard and an Elite slot are both open, the user shall choose which kind of quest to create (decided 12/25/2026).

### **REQ-QUEST-018**

The system shall not deal activities marked CHOSEN as Random or attribute cards until the user has chosen them once.  
---

# **6\. Achievement Requirements**

### **REQ-ACH-001**

The system shall support achievements.

### **REQ-ACH-002**

Achievements shall have defined unlock criteria.

### **REQ-ACH-003**

The system shall automatically evaluate achievement criteria.

### **REQ-ACH-004**

The system shall notify users when achievements are unlocked.

### **REQ-ACH-005**

The system shall maintain a record of unlocked achievements.

### **REQ-ACH-006**

Achievement progress shall persist between sessions.

---

# **7\. Buff and Debuff Requirements**

### **REQ-BUFF-001**

The system shall support temporary buffs. Buffs start at Level 2 and are earned from activity logs and from one sleep check-in a day, as defined in \[PROGRESSION\]BUFFS\_DEBUFFS and \[PROGRESSION\]SLEEP\_SYSTEM. All active buffs together shall add at most 25%. The sleep check-in shall be asked once a day, its first answer shall be final, and the question shall not stay on the character sheet (decided 01/02/2027).

### **REQ-BUFF-002**

The system shall support temporary debuffs. Debuffs start at Level 2 and last the whole day after the one that caused them.

### **REQ-BUFF-003**

Buffs may modify:

* XP gains  
* Quest rewards  
* Progression rates

### **REQ-BUFF-004**

Debuffs may modify:

* XP gains  
* Quest availability  
* Reward rates

### **REQ-BUFF-005**

The system shall display active buffs and debuffs on the character profile.

### **REQ-BUFF-006**

The system shall automatically remove temporary effects upon expiration. An effect shall start from when the activity was done, not when it was logged. When that changes, the system shall work out again the XP of the logs and completed quests the effect applied to (decided 12/25/2026).

---

# **8\. Currency Requirements (Later Phase)**

Out of MVP scope: currency is planned for a later phase. These requirements are kept for that phase and are not built or tested in the MVP.

### **REQ-CUR-001**

The system shall maintain a player currency balance.

### **REQ-CUR-002**

The system shall award currency from designated activities.

### **REQ-CUR-003**

The system shall display current currency balance.

### **REQ-CUR-004**

The system shall support currency spending.

### **REQ-CUR-005**

Currency may be used for:

* Quest rerolls  
* Cosmetics (streak protection now comes from Ilyra's Grace, which is never bought)  
* Future unlocks

### **REQ-CUR-006**

The system shall prevent currency balances below zero.

---

# **9\. Interest Scoring Requirements**

### **REQ-INT-001**

On hold and not part of the MVP: REQ-INT-001 to 006 (decided 12/27/2026). The system shall maintain interest scores on four catalog tiers (category, specialization, skill and activity), as defined in \[PROGRESSION\]ADAPTIVE\_QUESTING\_SYSTEM.

### **REQ-INT-002**

Quest card picks, quest completion, activity logs and interests picked by the player shall positively influence related interest scores.

### **REQ-INT-003**

Quest card rerolls, quest drops and quest swaps shall negatively influence related interest scores.

### **REQ-INT-004**

Interest scores shall be updated automatically following user interactions.

### **REQ-INT-005**

The system shall use interest scores when selecting future quest recommendations.

### **REQ-INT-006**

The system shall persist interest scores between sessions.

---

# **10\. Personalized Recommendation Requirements**

### **REQ-REC-001**

On hold and not part of the MVP: REQ-REC-001 to 004 (decided 12/27/2026). The system shall recommend quests based on interest scores.

### **REQ-REC-002**

The system shall prioritize quests aligned with demonstrated player interests.

### **REQ-REC-003**

The system shall continue presenting occasional exploratory quests outside established interests.

### **REQ-REC-004**

The recommendation system shall support future weighting parameters.

Examples:

* Difficulty preference  
* Skill growth goals  
* Completion history

---

# **11\. Streak Requirements**

### **REQ-STREAK-001**

The system shall maintain a daily activity streak. A game day counts when the user logs at least one activity (decided 12/04/2026). Rules: \[PROGRESSION\]STREAK\_SYSTEM.

### **REQ-STREAK-002**

Streaks shall increase when minimum activity requirements are met.

### **REQ-STREAK-003**

Waits for the mobile app and not part of the MVP (decided 12/27/2026). The system shall notify users when a streak is at risk.

### **REQ-STREAK-004**

The system shall support streak preservation through Ilyra's Grace, as defined in \[PROGRESSION\]STREAK\_SYSTEM.

### **REQ-STREAK-005**

Streak status shall be displayed on the character profile.

### **REQ-STREAK-006**

The first visit of each game day shall show the user's running streaks, with a fire that grows when the main streak reaches 3, 7, 30 and 100 days, or an unlit brazier when no main streak is running. Seeing it shall earn nothing and shall not count as activity (decided 12/28/2026).

### **REQ-STREAK-007**

The weekly fitness streak shall count days with at least 5 minutes of any physical activity, with a goal of 3 days a week (decided 12/28/2026).

---

# **12\. Data Persistence Requirements**

### **REQ-DATA-001**

The system shall persist:

* Character level  
* XP  
* Skills  
* Achievements  
* Interest scores  
* Quest history  
* Buffs and debuffs

### **REQ-DATA-002**

User progression data shall remain available after logout and subsequent login.

### **REQ-DATA-003**

Achievements and progression milestones shall never be lost through normal application use, except that a log correction shall take back an achievement it makes untrue (decided 12/15/2026).

# **13\. Level Unlock Requirements**

### **REQ-UNLOCK-001**

The system shall limit how many skills a user tracks (skill slots) and how many Standard and Elite quests a user can hold at once (quest slots) by character level, as defined in [\[PROGRESSION\]LEVEL\_UNLOCKS](https://docs.google.com/document/d/1Z5hKXBQkyoPrQVQuSccUkf7Ey8o7pWos_XlCfXwHNgE/edit).

### **REQ-UNLOCK-002**

The system shall unlock systems and features at the character levels defined in [\[PROGRESSION\]LEVEL\_UNLOCKS](https://docs.google.com/document/d/1Z5hKXBQkyoPrQVQuSccUkf7Ey8o7pWos_XlCfXwHNgE/edit).

### **REQ-UNLOCK-003**

The system shall announce new unlocks on the level-up screen.

### **REQ-UNLOCK-004**

The character profile shall display the next unlock and the level it unlocks at.

### **REQ-UNLOCK-005**

Unlocks shall never be removed once earned.

### **REQ-UNLOCK-006**

The system shall log activities for skills that are not in a skill slot, use them for skill suggestions and award their skill XP, without showing it until the skill is slotted.

### **REQ-UNLOCK-007**

The system shall let users swap the skill in a slot for one that isn't in a slot, once every 14 days per slot, and shall suggest skills for empty slots and swaps from the last 90 days of logs (decided 12/28/2026).

### **REQ-UNLOCK-008**

From Level 10, the system shall show an identity title based on the specialization with the most mastery XP from logged activities in the last 90 days, and shall show a recap at Levels 10 and 20 that can be opened again (decided 12/28/2026).

### **REQ-UNLOCK-009**

From Level 7, the system shall let users pick up to 3 active quests as the day's focus (decided 12/28/2026).

### **REQ-UNLOCK-010**

From Level 13, attributes and skill mastery shall fade when they go unused, with a warning first, and shall recover at double speed. Fading shall never lower the character level or take back an unlock or an achievement (decided 12/28/2026).

### **REQ-UNLOCK-011**

The system shall open one Codex entry at each level from 5 to 12 (decided 12/28/2026).

### **REQ-UNLOCK-012**

Set aside, not part of any round (decided 12/30/2026). The system shall let a skill slot be swapped every 7 days instead of every 14, from a level still to be chosen.

### **REQ-UNLOCK-013**

Set aside, not part of any round (decided 12/30/2026). The system shall show a report on each calendar month that can be opened again, from a level still to be chosen.

# 14\. Day and Logging Requirements

### **REQ-TIME-001**

The system shall work out each user's game day from their time zone (the day ends at midnight, with a late-night window until 3:00 AM), as defined in \[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES. Daily limits, streaks and stale quests shall use the game day.

### **REQ-TIME-002**

Time zone and sleep schedule changes shall take effect straight away. A time zone change shall never move the game date backward.

### **REQ-LOG-001**

The system shall let users change the activity, version, amount or time of, or delete, logs from the current game day (and, until 3:00 AM, from the day that just ended), and shall recalculate XP, daily limits, quest progress and achievements to match (\[PRODUCT\]ACTIVITY\_CATALOG, Log corrections). Every log shall have the time the activity was done, set to now unless the user picks another time that day (decided 12/25/2026). The system shall list each activity once, without showing its Light, Moderate or Heavy version, and shall start a log at the user's last amount for that activity, or at what the quest still needs when turning in a quest (decided 12/26/2026).

### **REQ-LOG-002**

A log that counted toward a completed quest shall be editable. If an edit leaves the quest short of its target, the system shall warn the user, then undo the quest and take back its rewards and any achievement the edit makes untrue (decided 12/15/2026).

### **REQ-LOG-003**

The system shall end a day the user didn't end at 3:00 AM, and shall let the user finish it once, until midnight that day. Activities added shall count as if logged on time, including for quests, streaks, buffs and daily limits. Rules: \[PRODUCT\]LOGOUT\_RITUAL (decided 12/27/2026). From Round 12, the system shall instead let users log for any of the 3 days before today from the log form, count those logs toward quests that were active then, let users change them for 2 hours after saving, and ask about yesterday only when nothing was logged then and the user didn't end that day (B-100, decided 12/29/2026).

### **REQ-LOG-004**

A log card shall show the attribute points and any mastery-up the log gave, and no XP. The day's character XP from logs shall show once, as a total next to the day's logs (decided 12/14/2026).

### **REQ-LOG-005**

The system shall let each user create up to 10 activities of their own, after showing close matches from the catalog. The system shall work out their XP, limits and amounts, and shall never let the user set them. Rules: \[PRODUCT\]ACTIVITY\_CATALOG, Your Own Activities (decided 12/28/2026).

# 15\. Look and Feel Requirements

### **REQ-LOOK-001**

The app shall have one dark look on every device, as defined in \[ART\]VISUAL\_DIRECTION, with a text contrast of at least 4.5 to 1 (decided 12/28/2026). The filled part of a progress bar shall have a contrast of at least 3 to 1 against its empty part (decided 01/02/2027).

### **REQ-LOOK-002**

Every attribute, except Vitality while it's on hold, and every activity shall have an icon. An activity's color shall be the color of the attribute it trains (decided 12/28/2026).

### **REQ-LOOK-003**

A finished quest and a level-up shall each open a full screen that shows what was gained. When the device asks for reduced motion, it shall show without animation (decided 12/28/2026).

### **REQ-LOOK-004**

The system shall play an opening song on the first visit of each game day, quiet background sound that suits the screen, and sound effects for finished quests, level-ups, achievements and log gains. The user shall be able to stop the song and turn each kind of sound off (decided 12/28/2026). All of them shall be on at first (decided 12/30/2026).

### **REQ-LOOK-005**

Text on ordinary screens shall be one short line per spot, with reasons behind a tap. Health and safety, privacy, and warnings before something is deleted or taken back shall keep their full wording (decided 12/28/2026).

### **REQ-LOOK-006**

From Round 13, switching between the main tabs shall turn a page, with a soft page sound and a short vibration on devices that support it. The user shall be able to turn off the page turn and its sound separately, and tabs shall switch without either when the device asks for reduced motion (decided 12/30/2026).

### **REQ-LOOK-007**

From Round 13, the first visit of each game day shall open through a pair of guild doors onto the user's streaks, in a daytime or night scene that matches the user's local time (decided 12/30/2026).

### **REQ-LOOK-008**

From Round 13, a guild hall shall show the user's 7 newest achievements and one orb for each attribute, brighter the more of the last 14 days it was trained. The user shall see it after ending the day and shall be able to visit it at any time. It shall earn nothing (decided 12/30/2026).

### **REQ-LOOK-009**

From Round 13, ending the day shall replay it as one orb's journey past the day's logged activities. The user shall be able to skip it, and to watch it again until the next day ends (decided 12/30/2026).

### **REQ-LOOK-010**

From Round 13, a bar that gained XP, mastery XP or attribute points shall fill with an animated edge and a sound that ends as it lands: on a log's card, on a finished quest's screen and on the character sheet. When the device asks for reduced motion, it shall show its final value without animation (decided 01/02/2027).  
---

# **MVP Success Criteria**

The MVP shall be considered functionally complete when a user can:

1. Log in.  
2. Create or view their character.  
3. Pick quests from quest cards.  
4. Complete quests.  
5. Earn XP.  
6. Level skills.  
7. Unlock skill slots, quest slots and features by leveling up.  
8. Unlock achievements.  
9. Maintain streaks.  
10. Receive personalized quest recommendations.  
11. Observe buffs and debuffs affecting progression.  
12. Return on a later day and continue progression from the previous state.

## **Change Log**

* 12/04/2026: v0.4. REQ-STREAK-001 decided: a game day counts when the player logs at least one activity (\[PROGRESSION\]STREAK\_SYSTEM).  
* 12/14/2026: v0.5. Game day and settings requirements match midnight days: the day ends at midnight with a late-night window until 3:00 AM, settings changes apply straight away, and the day that just ended stays open for corrections until 3:00 AM.  
* 12/14/2026: v0.6. Stale quests replace the new-day choice (REQ-QUEST-011, decided 12/14/2026): a Standard quest with no progress for 3 game days, or 7 for Rare and Epic quests, asks the user to keep or swap it. Quests can also be dropped at any time, and drops lower interest like swaps (REQ-QUEST-010, REQ-INT-003).  
* 12/15/2026: v0.7. Log edits follow B-048 (REQ-LOG-001): the activity, version or amount can be changed. Logs behind a completed quest are no longer locked; an edit that leaves the quest short undoes it (REQ-LOG-002), and a correction takes back any achievement it makes untrue (REQ-DATA-003, decided 12/15/2026).  
* 12/24/2026: v0.8. Quest cards can be modified and created from an attribute or a skill, fresh cards are asked for once a day, and rerolls are 3 a day in each slot (REQ-QUEST-001, 003, 004, 015, 017). Some activities wait to be chosen before they're dealt (REQ-QUEST-018). The quest log and character sheet show the total of completed quests (REQ-QUEST-009). Logs for unslotted skills earn skill XP, shown once slotted (REQ-SKILL-008, REQ-UNLOCK-006).  
* 12/24/2026: v0.9. The daily question is only about quest cards from an earlier day (REQ-QUEST-001). A target stops at the activity's maximum amount per log, and an activity can be in only one active quest at a time (REQ-QUEST-003) (decided 12/24/2026).  
* 12/24/2026: v0.10. A card changed to another category gets a line from that category's mentor (REQ-QUEST-003), and cards from an attribute or a skill stay until they're used or replaced (REQ-QUEST-017) (decided 12/24/2026).  
* 12/24/2026: v0.11. Buffs and debuffs start at Level 2, and Well Rested comes from a daily sleep check-in (REQ-BUFF-001, REQ-BUFF-002). A quest undone by a log edit can return beside another quest for the same activity (REQ-QUEST-003) (decided 12/24/2026).  
* 12/25/2026: v0.12. Round 7: Elite quests and upgrades have their rules (REQ-QUEST-002, 003, 010, 012, 014, 016 and 017\) (decided 12/25/2026).  
* 12/25/2026: v0.13. Every log has the time it was done (REQ-LOG-001). It decides when effects start (REQ-BUFF-006) and whether a log counts toward a quest (REQ-QUEST-016) (B-083, decided 12/25/2026).  
* 12/26/2026: v0.14. Activities show once with no version tags, and logs start at the last amount (REQ-LOG-001). A modified card's target decides its version (REQ-QUEST-003) (B-084 and B-085, decided 12/26/2026).  
* 12/26/2026: v0.15. An upgrade offer is answered as part of accepting the quest (REQ-QUEST-002) (decided 12/26/2026).  
* 12/27/2026: v0.16. Interest scoring and personalized recommendations (REQ-INT-001 to 006 and REQ-REC-001 to 004\) are on hold and not part of the MVP. REQ-DATA-001 doesn't need interest scores until they're built (decided 12/27/2026).  
* 12/27/2026: v0.17. The streak-at-risk warning (REQ-STREAK-003) waits for the mobile app, with all notifications (decided 12/27/2026).  
* 12/27/2026: v0.18. REQ-LOG-003 is new: a day the user didn't end closes at 3:00 AM and can be finished until midnight. An Elite quest on its last day waits for it (REQ-QUEST-010) (decided 12/27/2026).  
* 12/28/2026: v0.19. REQ-UNLOCK-007 to 011 are new, for Round 10: skill swaps and suggestions, identity titles and recaps, the daily focus, fading and the Codex. Avatars come in Round 11 (decided 12/28/2026).  
* 12/28/2026: v0.20. The Codex opens from Level 5 to 12 (REQ-UNLOCK-011, decided 12/28/2026).  
* 12/28/2026: v0.21. REQ-CHAR-004, REQ-STREAK-006, REQ-LOG-004 and REQ-LOOK-001 to 003 are new, for Round 11: avatars, the daily login, log cards that show gains, the new look, icons and reward screens (decided 12/28/2026).  
* 12/28/2026: v0.22. REQ-STREAK-006 covers the login with no streak running (decided 12/28/2026).  
* 12/28/2026: v0.23. REQ-STREAK-007, REQ-UNLOCK-012 and 013 and REQ-LOG-005 are new, for Round 12: the fitness streak, faster skill swaps, monthly reports and your own activities (decided 12/28/2026).  
* 12/28/2026: v0.24. REQ-LOOK-004 is new, for music and sound in Round 12 (decided 12/28/2026).  
* 12/28/2026: v0.25. REQ-LOOK-005 is new, for shorter text (R11.6, decided 12/28/2026).  
* 12/29/2026: v0.26. REQ-LOG-003 covers logging for another day, from Round 12 (B-100, decided 12/29/2026).  
* 12/29/2026: v0.27. REQ-LOG-003: yesterday isn't asked about when the user ended that day (B-100, decided 12/29/2026).  
* 12/30/2026: v0.28. REQ-UNLOCK-012 and 013 are set aside, because Levels 14 and 17 are left open (B-090, decided 12/30/2026).  
* 12/30/2026: v0.29. REQ-LOOK-006 to 009 are new, for Round 13: turning pages, the guild doors, the guild hall and the day's journey. REQ-CHAR-004 covers the three new avatars (decided 12/30/2026).  
* 12/30/2026: v0.30. REQ-LOOK-004: every kind of sound is on at first (B-091, decided 12/30/2026).  
* 01/02/2027: v0.31. REQ-LOOK-010 is new, for bars that burn as they fill, and REQ-LOOK-001 sets their contrast (B-105). REQ-BUFF-001: the sleep check-in is asked once a day and its first answer is final (B-106, decided 01/02/2027).

