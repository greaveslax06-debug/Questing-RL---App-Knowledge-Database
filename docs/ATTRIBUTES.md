<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1I6-awI409J4xLpGyYjlLe0COdXKP2qAE7eC5zW1TDc0/edit | Exported 2026-12-30 -->

# **Attributes**

**Version: 0.17**  
**Status:** Draft  
**Last Updated: 12/30/2026**  
**Owner:** Travis  
**Related:** [\[PRODUCT\]ACTIVITY\_CATALOG](https://docs.google.com/document/d/1IcxU-UVlSA1vQXd38m4ZQQS6CN2XtIwVCiNsK9BJdag/edit), [\[DATA\_SCHEMAS\]ACTIVITY\_CATALOG](https://docs.google.com/spreadsheets/d/1HUEAA8oDD_3N7X6Gc3XCCvXTz_58VUtIGKkcBciWClQ/edit), [\[PROGRESSION\]LEVEL\_UNLOCKS](https://docs.google.com/document/d/1Z5hKXBQkyoPrQVQuSccUkf7Ey8o7pWos_XlCfXwHNgE/edit), [\[PRODUCT\]CORE\_DESIGN\_PRINCIPLES](https://docs.google.com/document/d/1NcxW5eoDpkytSCMkMYHIOmqkvvq8BPd2bvaUUP6ZiVQ/edit)

## **Purpose**

Attributes are the character's core stats. This is the single source of truth for which attributes exist, what builds them, how they change and how they affect the game. The attribute mapped to each activity is in the catalog spreadsheet.

## **Design Principle: Everything Should Be Felt**

An attribute belongs in Questing RL only if the player can feel it change in real life. When Strength goes up, the player should be able to lift more. When Endurance goes up, the stairs should feel easier. If a number can't be felt, it's just a number.  
Every attribute has to pass four tests:

> * **Felt within weeks.** The player notices the change in daily life.  
> * **Built by training, faded by neglect.** It responds to effort and slips without it, the way real fitness, knowledge and habits do.  
> * **Checkable against something real**, even roughly: a push-up count, a mile time, the longest focus session.  
> * **Broader than a skill.** Skills are specific (Guitar, Tennis). Attributes are general capacities that several skills build and that carry over to everything else. Guitar and tennis both build Dexterity.

## **Describe Actions, Not Personality**

The app reports what the player did. It never makes claims about who they are. A message like "You're more charismatic now" can backfire if the player doesn't feel that way. A message like "Charisma 14: 9 conversations and 2 presentations this month" is simply true.  
This applies to every attribute, and matters most for Charisma and Focus.

## **The Seven Attributes**

| Attribute | Code | Type | What the player feels | Built by | Real-world check |
| :---- | :---- | :---- | :---- | :---- | :---- |
| Strength | STR | Built | Heavier lifts. Carrying, lifting and climbing get easier. | Strength training, bodyweight work, climbing | Max push-ups or a tracked lift |
| Endurance | END | Built | Stairs don't wind you. You can walk, run or play for longer. | Cardio, hiking, rucking, swimming, gardening, paddling, camping | Time for a mile walk or run |
| Dexterity | DEX | Built | Your hands and body do what you intend: coordination and balance. | Instruments, sports, drawing, painting, crafts, cooking | Learning a new chord or song, holding a balance |
| Knowledge | KNO | Built | You can explain, recall and use what you've learned. | Study, reading, courses, languages, technical work | Courses finished, quiz scores, words learned |
| Focus | FOC | Built | Longer stretches of deep work, less reaching for your phone, calmer under pressure. | Meditation, deep work, planning, journaling, chess, patient hobbies like fishing | Longest uninterrupted session |
| Vitality | VIT | Rolling | Waking up rested, steady energy, fewer crashes. | Sleep, nutrition, hydration, rest and recovery, including stretching, yoga, foam rolling and massage | How you feel, backed by sleep and water averages |
| Charisma | CHA | Built | Conversations, presenting and leading take less effort. | Leading meetings, presenting, mentoring, feedback, networking, difficult conversations, performing | Conversations held, presentations given, meetings led |

**Charisma** measures social practice, not personality. It goes up because the player had the conversation, gave the presentation or led the meeting, and the app describes it that way.

## **Built and Rolling Attributes**

> * **Built attributes** (Strength, Endurance, Dexterity, Knowledge, Focus, Charisma) go up slowly through training and fade slowly without it, the way real training and detraining work.  
> * **Vitality is rolling.** It's calculated from the last 14 days of sleep, nutrition, hydration and recovery logs. A good week raises it and a rough week lowers it, the way energy actually feels. It's always current, so it needs no separate decay rule.  
> * **Vitality is on hold** (decided 12/12/2026). It's left out for now because it may need reworking. Its activities earn no attribute points, and the character sheet shows the other six attributes.

## **Earning Attribute Points**

> * Every activity version in the catalog raises one attribute: Light gives 1 point, Moderate 2 and Heavy 3\.  
> * Attribute points are earned even when the activity's skill isn't in one of the player's skill slots. The body and mind change whether or not the app is tracking that skill, so the attribute should too.  
> * **Daily credit instead of a flat cap:** all of a day's logs for one attribute are added together and credited with diminishing returns past the player's optimal load (see Daily Credit and Diminishing Returns). This replaces the earlier proposal of 6 points per attribute per day.  
> * Attribute level is calculated from total credited points, using the curve under Attribute Levels.  
> * **Past logs:** when attributes go live, each character's past days are credited once, in order, using the level each attribute had on that day, and shown as one moment (decided 12/12/2026).

## **Daily Credit and Diminishing Returns**

Real training has a sweet spot. Up to it, more work means more progress. Past it, each extra hour adds less and raises the risk of injury and burnout. The daily credit rules follow that pattern.

> * **Load:** each log adds its version's attribute points (Light 1, Moderate 2, Heavy 3\) multiplied by amount ÷ the version's default amount. A 90-minute Heavy gym session (default 60 minutes) is 3 × 90 ÷ 60 \= 4.5. All of the day's logs for an attribute are added together, so splitting a session changes nothing as long as each part is the same version.  
> * More never counts for less: when the amount picks the version (\[PRODUCT\]ACTIVITY\_CATALOG, Logging Flows), a log below the next version's default amount never has more load than that version's default session. So a Light log stops at 2 and a Moderate log at 3\. With push-ups (10, 30 and 75), 20, 29 and 30 all have a load of 2, and 75 has 3\. Heavy logs keep growing past their default (decided 12/24/2026).  
> * **Optimal load:** set by the player's current level in that attribute. Levels 1 to 4: 1\. Levels 5 to 9: 2\. Levels 10 to 14: 3\. Levels 15 to 20: 4\. This matches the catalog's suggestion thresholds for Moderate (level 5\) and Heavy (level 10\) versions. Personal Adjustments below can move it.  
> * **Credit:** with r \= the day's load ÷ optimal load, the day earns full credit up to r \= 1, half credit from 1 to 2, a quarter from 2 to 3 and nothing past 3\. The most a day can earn is 1.75 times the optimal load.  
> * **Well-Paced bonus:** \+20% of the optimal load when r is between 1 and 1.5. Going far past the optimal load gives up the bonus.  
> * **Credited points:** optimal load × credit, plus the bonus.

**Example:** Strength 3, so the optimal load is 1, and the quest is a 30-minute Light gym session.

> * 30-minute Light session: load 1.0, credit 1.2 (full credit plus Well-Paced).  
> * 44 minutes, still Light: load 1.47, credit 1.43 (still Well-Paced).  
> * 45-minute Moderate session: load 2.0, credit 1.5.  
> * 90-minute Heavy session: load 4.5, credit 1.75, and the strain rule below triggers Overtrained.

The 90-minute session earns about 45% more than the 30-minute one for four and a half times the load. Two 30-minute sessions on separate days earn 2.4. Going from Strength 3 to 4 costs 7 points, so the long session moves the player about a quarter of the way.

## **Load Pools**

Some attributes draw on the same capacity. A gym session and a tennis match train different attributes (Strength and Dexterity), but both tire the same body. Load pools group the attributes that share a capacity, so the game can tell when the player has done enough of one kind of effort for the day.

* **Physical:** Strength, Endurance and Dexterity.  
* **Mental:** Knowledge, Focus and Charisma.  
* **Recovery:** Vitality. Never full, so it's never reduced and never left out of quest offers. While Vitality is on hold, the Recovery pool holds the activities mapped to Vitality (sleep, nutrition, hydration, rest and recovery), which earn no attribute points (decided 12/12/2026). Stretching, yoga and foam rolling moved here from Dexterity on 12/15/2026: they keep the Dexterity they had already credited, and from then on they're Recovery activities, never reduced and never counted toward Overtrained.

How a pool is measured:

* **Pool load:** the day's load for all of the pool's attributes added together, using the same load as Daily Credit above.  
* **Pool optimal load:** the highest optimal load among the pool's attributes, after Personal Adjustments.  
* **Pool fill:** pool load ÷ pool optimal load. A fill of 1 means the pool has reached its optimal load for the day.

Pools don't change attribute points, which still follow Daily Credit for each attribute. Pools drive two rules in \[PROGRESSION\]QUEST\_SYSTEM: diminishing returns on Standard quest and activity XP, and the room check on Standard quest offers. Elite quests follow neither (decided 12/25/2026). Which attributes belong to which pool is a setting.

## **Overtraining and Intensity Scores**

Each activity version in the catalog has an intensity\_score from 1 to 10 for how hard it is on the body or mind: sleep and drinking water score 1, walks 2 to 4, a Heavy gym session 8 and the hardest HIIT workout 9\. Light versions sit one point below the activity's base score and Heavy versions one point above.

> * **Strain:** each log's load multiplied by intensity\_score ÷ 5\. A score of 5 counts at face value, a walk at a fraction of it, and the hardest work at up to twice.  
> * **Overtrained:** triggers when a day's strain for Strength, Endurance or Dexterity reaches 3 times the player's optimal load. High-intensity work reaches the threshold sooner and gentle work later or never. A beginner's 60-minute walk has a strain of 2.4 and doesn't trigger it. A 90-minute Heavy gym session has a strain of 7.2 and does. Its effect lasts the whole next day: \-10% Fitness mastery XP, and 25% fewer points for each attribute that was strained. The cut is taken from that day's credited points, after the daily credit rules (decided 12/24/2026). When it applies, and what doesn't count toward it, is in \[PROGRESSION\]BUFFS\_DEBUFFS.  
> * **Credit is unchanged:** intensity only affects the overtraining check, not how many attribute points a day earns. The Overtrained effect comes the day after.  
> * **Mental attributes:** Knowledge, Focus and Charisma keep the Burnout Warning trigger (10 or more hours of focused work) in the MVP. Applying the strain rule to them is post-MVP, together with readiness.  
> * This replaces the old Overtrained trigger of 3 or more Heavy Fitness activities in a day.

## **Attribute Levels**

Attributes range from 1 to 20 and every player starts at 1\. Going from level L to L \+ 1 costs (2L \+ 1\) × the optimal load at level L. In practice each level takes about two more good sessions than the one before, and each session has to be bigger as the optimal load grows. Pacing for 3 Well-Paced sessions a week:

> * Level 2: about 3 sessions, 1 week in total.  
> * Level 4: about 6 sessions for that level, 1 month in total.  
> * Level 5: about 8 sessions, 1.5 months in total.  
> * Level 10: about 16 sessions, 6.5 months in total.  
> * Level 15: about 24 sessions, 14 months in total.  
> * Level 20: about 33 sessions, 2 years or more in total.

Total points needed to reach each level: 2: 3, 3: 8, 4: 15, 5: 24, 6: 46, 7: 72, 8: 102, 9: 136, 10: 174, 11: 237, 12: 306, 13: 381, 14: 462, 15: 549, 16: 673, 17: 805, 18: 945, 19: 1,093, 20: 1,249.

## **Personal Adjustments**

Character creation asks for age, sex, weight and training experience (see \[PRODUCT\]CHARACTER\_CREATION). The starting proposal uses them as follows. These are starting points to tune with real data, not medical rules.

> * **Training experience:** sets the starting optimal load for Strength and Endurance, so a player who already trains isn't told their usual workout is overtraining. "Rarely or never" starts at 1, "1 to 2 times a week" at 2 and "3 or more times a week" at 3\. Every attribute still starts at level 1, and the attribute's own level takes over once it gives a higher optimal load.  
> * **Age:** moves the sweet spot for Strength, Endurance and Dexterity, because recovery slows with age. The optimal load used to calculate r is multiplied by 1.0 under 35, 0.9 from 35 to 49, 0.8 from 50 to 64 and 0.7 from 65\. Credited points still use the unadjusted optimal load, so a well-paced session is worth the same at any age. Older players reach full credit and Overtrained with less load, which steers them toward more, shorter sessions.  
> * **Sex:** no adjustment proposed. Load is measured against the player's own sessions and the catalog's default amounts, not absolute weights lifted, so differences in absolute strength mostly don't apply. Collected for later use, for example hydration and nutrition targets.  
> * **Weight:** no adjustment to training load proposed. Collected for later use in hydration and nutrition targets and bodyweight exercise defaults.  
> * Post-MVP, readiness (recent load compared with the player's usual load) replaces the starting optimal load from training experience.  
> * **Answers and changes:** until a player has answered the intake, there's no age adjustment and the starting optimal load is 1\. A changed answer applies from that day on, and past days keep their credit (decided 12/12/2026).

## **Decay and Recovery**

> * **Grace period:** built attributes start to fade after 14 days without training that attribute, with a warning first.  
> * **Rate:** after the grace period, an attribute loses 2% of its total points per week. Knowledge loses 1%.  
> * **Floor:** an attribute never drops below 75% of its peak points.  
> * **Faster recovery:** points below the peak are earned at double speed until the attribute is back at its peak.  
> * Knowledge fades most slowly. Reviewing (flashcards, notes, exam prep) restores it quickly.  
> * Decay turns on with Skill Upkeep at Level 13 (see [\[PROGRESSION\]LEVEL\_UNLOCKS](https://docs.google.com/document/d/1Z5hKXBQkyoPrQVQuSccUkf7Ey8o7pWos_XlCfXwHNgE/edit)), so new players only see attributes go up. It's built in Round 10, and skill mastery fades by the same rules (\[PROGRESSION\]CHARACTER\_AND\_MASTERY, decided 12/28/2026).  
> * The days start counting when the player reaches Level 13, so nothing fades the moment they get there (decided 12/28/2026).  
> * The first loss comes once 14 full game days have passed without training, then again every 7 days. Any log that trains the attribute stops it and starts the days again.  
> * The warning shows on the attribute or skill itself, 3 days before the first loss, with no pop-up (decided 12/28/2026).  
> * A log added or corrected later, including through Missed Day Entry, counts on the day it was done, and the fading is worked out again.

## **How Attributes Are Shown**

> * Each attribute shows its level, a trend over the last 30 days and one plain-language line built from real logs. For example: "9 logs in 30 days, 4.5 hours. Up from 1." An attribute with no logs in the last 30 days says what builds it instead. Attribute text never uses the word "level", since that word means the character's level (decided 12/14/2026).  
> * Vitality shows its 14-day picture. For example: "Vitality 11: averaging 7.2 hours of sleep and 10 cups of water this week."  
> * Attributes are visible from Level 1 on the character sheet tab, next to the character's level, XP and current buffs. Quests and skills have their own tabs.  
> * Each attribute shows a progress bar toward its next level and a line such as "Strength 4 in about 3 sessions", so every session is felt even when the number doesn't change. A correction can lower an attribute with no warning first, because the day is simply credited again, and changing a training answer credits today again with the new answer (decided 12/14/2026).  
> * Each attribute has its own icon and color, which every activity that trains it also uses. They're in \[ART\]VISUAL\_DIRECTION, and Vitality gets its own when it's no longer on hold (B-058, decided 12/28/2026).  
> * In Round 13, the guild hall holds six glass orbs, one for each attribute, which the player sees when they walk in at the end of the day (B-098, decided 12/28/2026). They show balance, while the fire outside at login shows only the streak, so the morning screen stays uncluttered (decided 12/29/2026). An orb's brightness counts the days that attribute was trained in the last 14 days. Step 1, resting glass, is no days. Step 2 is 1 day, step 3 is 2, step 4 is 3, step 5 is 4, step 6 is 5 or 6, and step 7, a full blaze, is 7 days or more. Training every other day is enough for the full blaze, so rest days never hurt.  
> * A player is balanced when all six orbs are at step 4 or higher (decided 12/28/2026). The hearth in the hall then burns white-gold (decided 12/29/2026), and the login fire keeps its natural color. The orbs only show what's already logged: they earn nothing and change no points.  
> * For the orbs, a day counts once the attribute earns any points that day, and the day being ended is one of the 14 days (decided 12/30/2026). Vitality has no orb while it's on hold.

## **Readiness and Training Load (Post-MVP)**

### **Goal**

Every quest and suggestion should be challenging enough to grow the player, and never so much that it overwhelms them, burns them out, strains them or risks injury. In real life, tolerance for work grows gradually. The game should guide players toward their ideal threshold, not past it.

### **Basis**

Sports science commonly compares recent training load with longer-term load. Steady, gradual increases build capacity, while sudden spikes well above what someone is used to are associated with a higher risk of injury and burnout. The exact thresholds are debated, so the values below are starting points to tune with real player data, not medical rules.

### **How it works**

> * **Recent load:** attribute points earned in the last 7 days, per attribute.  
> * **Baseline:** the average weekly load over the last 4 weeks.  
> * **Readiness:** the attribute's level together with how recent load compares to baseline.

### **Rules**

> * **Grow gently.** Suggestions aim for a week slightly above baseline. Starting proposal: up to 10 to 20% above baseline.  
> * **Avoid spikes.** When recent load is well above baseline, the app offers lighter versions and recovery activities in that area, and doesn't offer quest upgrades there.  
> * **Ramp back after a break.** After time off, suggestions restart from lighter versions instead of where the player left off.  
> * **Earn the heavy work.** Heavy versions and Rare or Epic upgrades in an area are offered only when the attribute level and baseline support them. This replaces the simple skill-level thresholds used in the MVP.  
> * **Mental load counts too.** The same logic applies to Focus, Knowledge and Charisma, so long study or work streaks get balanced with lighter days. Burnout Warning stays the visible warning.  
> * **Recovery is progress.** After heavy days the app suggests sleep, mobility and rest activities, and Overtrained stays the visible warning for physical overload.  
> * **The player stays in control.** Readiness only shapes what's suggested and offered. Players can always log what they actually did, and accept or decline any quest.  
> * **Not medical advice.** The app doesn't diagnose or prescribe. Heavier physical suggestions include a short note to listen to your body and to check with a professional if you have a health condition. This part is in the MVP since 12/15/2026: activities with real physical risk carry a safety note on the quest card, on the log screen and after logging (B-062, see \[PRODUCT\]ACTIVITY\_CATALOG).

Readiness will be part of the quest selection logic in [\[AI\_SYSTEMS\]Quest\_Recommendation\_Engine](https://docs.google.com/document/d/1siA9QmfHiEf6W1zropEXOz3-XTsBhBRaFRh5P6GVqfg/edit).

## **Trials (Post-MVP)**

> * Optional check-ins every few weeks that test an attribute directly, for example "Strength Trial: max push-ups" or "Endurance Trial: time a mile."  
> * Results are saved as personal records and shown next to the attribute, so the number lines up with something the player actually did.  
> * Trials could become a quest type, and their results can feed readiness.  
> * Honor system, like all logging.

## **MVP Scope**

> * **MVP:** the attributes on the character sheet from Level 1 (six while Vitality is on hold), points earned from activities, the daily credit rules and attribute levels, the strain-based Overtrained rule, personal adjustments from character creation, the plain-language line, and decay as part of Skill Upkeep at Level 13, and safety notes on activities with real physical risk (B-062).  
> * **Post-MVP:** readiness and training load in quest selection, Trials, and attribute-based identity titles.

## **Open Decisions**

> * **Attribute curve:** decided 11/24/2026. See Attribute Levels.  
> * **Daily cap:** replaced on 11/24/2026 by daily credit with diminishing returns. The most a day can earn is 1.75 times the optimal load.  
> * **When attributes appear:** decided 11/24/2026. Visible from Level 1 on the character sheet.  
> * **Optimal load by activity type:** the starting rules use one optimal load per attribute level band. Some activity types may need their own optimal amounts once there is real data.  
> * **Personal adjustment values:** the age multipliers and the starting optimal load from training experience are first estimates to tune.  
> * **Intensity scores:** the base score for each activity in the catalog is a first estimate.  
> * **Overtrained effect:** decided 12/24/2026. It gives \-10% Fitness mastery XP the next day, and the strained attribute earns 25% fewer points that day.  
> * **Creative work:** songwriting and creative writing don't have a natural attribute. They're mapped to Focus for now.  
> * **Load thresholds:** the 10 to 20% growth target and what counts as a spike need tuning with real data.  
> * **Vitality:** on hold, decided 12/12/2026. Left out for now because it may need reworking (see Built and Rolling Attributes).

## **Change Log**

> * 11/23/2026: v0.1 created. Seven attributes: Strength, Endurance, Dexterity, Knowledge, Focus, Vitality and Charisma. Constitution reframed as Endurance and Vitality, Intelligence as Knowledge, Wisdom as Focus. Readiness and training load added as a post-MVP part of quest selection. Trials planned for later.  
> * 11/24/2026: v0.2. Attribute curve set: daily credit with diminishing returns past an optimal load, a Well-Paced bonus, and level costs of (2L \+ 1\) × optimal load. Overtrained now uses strain from the catalog's new intensity\_score column. Decay numbers set (2% a week after 14 days, 1% for Knowledge, floor at 75% of peak, double-speed recovery). Attributes visible from Level 1\. Personal adjustments from character creation added.  
> * 11/29/2026: v0.3. Load pools added (Physical, Mental and Recovery), with pool load, pool optimal load and pool fill. Used by the diminishing returns and room check in \[PROGRESSION\]QUEST\_SYSTEM. Attribute points are unchanged.  
> * 12/12/2026: v0.4. Vitality is on hold to be reworked: it earns no attribute points and isn't shown, and its activities stay in the Recovery pool. Past logs are credited once when attributes go live. A changed intake answer applies from that day on.  
> * 12/14/2026: v0.5. How Attributes Are Shown matches the Round 5 build: a 30-day line and trend, a line on what builds an attribute that has no recent logs, no word "level" in attribute text, and corrections and changed training answers credit the day again.  
> * 12/15/2026: v0.6. Stretching, yoga and foam rolling move from Dexterity to Vitality, so they join the Recovery pool (B-061, decided 12/15/2026). Dexterity is now coordination and balance; past Dexterity credit from those activities stays.  
> * 12/15/2026: v0.7. Safety notes move into the MVP: activities with real physical risk show a "listen to your body" note on the quest card, on the log screen and after logging (B-062, decided 12/15/2026).  
> * 12/15/2026: v0.8. Water is counted in cups, so the Vitality example uses cups (B-057, decided 12/15/2026).  
> * 12/24/2026: v0.9. When the amount picks the version, doing more never counts for less load (B-076, decided 12/24/2026). The worked example uses the gym's current default amounts.  
> * 12/24/2026: v0.10. Overtrained also takes 25% off the strained attribute's points the next day (decided 12/24/2026).  
> * 12/25/2026: v0.11. Load pools don't lower an Elite quest's XP (decided 12/25/2026).  
> * 12/28/2026: v0.12. Decay is built in Round 10\. The days start at Level 13, the warning shows 3 days before, and skill mastery follows the same rules (decided 12/28/2026).  
> * 12/28/2026: v0.13. Each attribute has an icon and a color, from Round 11 (decided 12/28/2026).  
> * 12/28/2026: v0.14. The stone circle, for a later round: an orb for each attribute, with seven steps set by the days trained in the last 14 (B-098, decided 12/28/2026).  
> * 12/29/2026: v0.15. The orbs move from the login fire into the guild hall, where the player sees them at the end of the day (B-098, decided 12/29/2026). The example of an attribute's line is shorter (B-096).  
> * 12/29/2026: v0.16. The hall's hearth burns white-gold when the player is balanced (B-098, decided 12/29/2026).  
> * 12/30/2026: v0.17. The orbs come in Round 13, and which days count for them is decided (B-098, decided 12/30/2026).