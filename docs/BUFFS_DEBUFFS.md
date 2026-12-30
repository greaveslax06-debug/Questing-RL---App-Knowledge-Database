<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1vXHxAs_Jz2T3jKqQ3BeMmP3dUXyzwAQGkahZMjS_6WU/edit | Exported 2026-12-29 -->

# **Buffs & Debuffs System**

Version: 0.9

Status: Draft. Built in Round 6\.

Last Updated: 12/29/2026

Owner: Travis

Related: \[PROGRESSION\]SLEEP\_SYSTEM, \[PROGRESSION\]ATTRIBUTES, \[PROGRESSION\]QUEST\_SYSTEM, \[PRODUCT\]ACTIVITY\_CATALOG, Effects tab of the \[DATA\_SCHEMAS\]ACTIVITY\_CATALOG spreadsheet

## **How Buffs and Debuffs Work**

These are the rules the app follows (decided 12/24/2026). The Effects tab of the catalog spreadsheet holds the approved list, and The Effects below matches it.

* Start: buffs, debuffs and the sleep check-in begin at Level 2\. Nothing is earned before then.  
* What earns them: activity logs, through the effect\_rule column of the catalog, and the sleep check-in, which gives Well Rested. A log past the daily reward limits still earns its buff. Physical therapy gives none, so nobody is nudged past their therapist's plan.  
* A buff starts with the next thing the player does. The log that earned it isn't boosted, and neither is a quest that log finishes.  
* Times go by when an activity was done, not when it was logged. Breathwork done at 8:00 AM gives Centered until noon, even if it's logged in the evening. A log gets the buffs that were active when it was done, and a quest gets the ones active when the log that finished it was done (decided 12/25/2026).  
* The same buff refreshes instead of stacking: a 4-hour buff starts its 4 hours again.  
* How long they last: "rest of the day" ends at midnight. A log made after midnight that counts for the day before uses that day's effects. The 4-hour buffs run by the clock, even past midnight. A debuff lasts the whole day after the one that caused it.  
* What they change: "skill XP" means mastery XP for the skills the effect names, whether or not they're in a slot. "XP from everything" means character and mastery XP from quests and activity logs. Achievements and the sleep check-in always pay their listed amounts.  
* Order: diminishing returns first, then buffs and debuffs, then one rounding to a whole number, halves up. The per-activity limit and the 15 XP daily cap come last, so the cap still holds.  
* All active buffs together add at most 25%. Debuffs come off after that: \+35% in buffs with Overtrained is \+25% \- 10% \= \+15%.  
* Small numbers round: \+10% turns 5, 10 and 20 mastery XP into 6, 11 and 22\. A 5% buff leaves 5 at 5, and \-10% leaves 5 at 5 too, so the smallest logs don't always change.  
* Edited logs: editing or deleting the log that earned a buff takes the buff back if nothing else that day earned it, and that day's later logs are worked out again. A completed quest the buff affected is worked out again too, up or down (decided 12/25/2026, replacing the rule that completed quests keep their XP). Changing when a log was done, or adding a log with an earlier time, works the same way. It changes only what buffs and debuffs did: diminishing returns and the daily limits stay in the order things were logged. Extra XP fits in what's left of the daily limits, so adding a log never lowers another log's XP or a quest's, even when it brings a debuff to logs made after midnight (as built in R7.1b). Quests completed before R7.1b keep the XP they paid. Moving or deleting a log can lower XP, and the app warns first when a completed quest would lose some (decided 12/25/2026). A debuff is worked out from the day's logs, so an edit can remove it too.  
* Missed Day Entry gives no buffs or debuffs, and isn't changed by any. Finishing yesterday's logout (Round 9\) does both, as if logged on time (\[PRODUCT\]LOGOUT\_RITUAL, decided 12/27/2026). When Round 12 replaces both with logging for another day (B-100), the split stays the same: yesterday's logs do both, and older days do neither (decided 12/29/2026).  
* Debuffs come from what was logged, not from opening the app, so skipping a day doesn't avoid one.  
* Display: the Character tab lists active buffs and debuffs with what each one does and the time left. Tapping one shows what earned it. A log's result says when a buff starts, and the day recap lists the ones that day earned. The words describe what happened and never shame the player.

## **The Effects**

Burnout Warning counts the Deep work activity only. Overtrained uses strain (\[PROGRESSION\]ATTRIBUTES, Overtraining and Intensity Scores). For an effect that needs a daily total (dailyMin in the catalog), only the versions of the activity that have the rule add up, in any order. All three versions of Healthy eating have the rule for Nourished, so every meal counts (decided 12/25/2026).

| Effect | What it does | Lasts | Earned by |
| :---- | :---- | :---- | :---- |
| Well Rested | \+5%, \+10% or \+15% XP from everything | Rest of the day | A sleep check-in of Decent, Good or Great |
| Hydrated | \+10% Health skill XP | Rest of the day | 6 or more cups of water in a day |
| Nourished | \+10% Fitness skill XP | Rest of the day | 3 or more healthy meals in a day |
| Energized | \+10% Fitness skill XP | 4 hours | A Moderate or Heavy cardio, strength or sports session |
| Fresh Air | \+5% XP from everything | 4 hours | Time outdoors (most outdoor activities have a minimum, usually 30 or 60 minutes) |
| Focused Mind | \+10% Education and Career skill XP | 4 hours | 10 or more minutes of meditation |
| Centered | \+5% XP from everything | 4 hours | Breathwork, journaling, gratitude, a body scan, relaxation, or Moderate or Heavy mobility work |
| In the Zone | \+10% Career skill XP | Rest of the day | 90 or more minutes of deep work or coding in one session |
| Scholar's Momentum | \+10% Education skill XP | Rest of the day | 60 or more minutes of study, homework, exam prep, research, coursework or certification study in one session |
| Inspired | \+10% Hobbies skill XP | Rest of the day | A Moderate or Heavy music, art or craft session |
| Connected | \+10% Leadership, Communication and Career Development skill XP | Rest of the day | Mentoring, one-on-ones, networking, informational interviews or collaboration |
| Burnout Warning (debuff) | \-10% Career skill XP | The next day | 10 or more hours of deep work in a day |
| Overtrained (debuff) | \-10% Fitness skill XP, and 25% fewer points for each strained attribute | The next day | A day's strain for Strength, Endurance or Dexterity reaches 3 times the optimal load |

## **Change Log**

* 12/24/2026: v0.2. The rules for Round 6: when effects start, how long they last, what they change, the order, the cap, and edits. The effects match the approved Effects tab. Overtrained also takes 25% off the strained attribute's points. The older sections are kept as early ideas (decided 12/24/2026).  
* 12/25/2026: v0.3. Nourished counts only meals, not snacks. A daily total adds up only the versions of an activity that have the effect's rule (decided 12/25/2026).  
* 12/25/2026: v0.4. Healthy eating no longer has a Snack version (B-082), so all of its versions count toward Nourished.  
* 12/25/2026: v0.5. Buffs go by when an activity was done, and completed quests are worked out again when a buff that affected them changes (B-083, decided 12/25/2026).  
* 12/26/2026: v0.6. Two details from the R7.1b build: adding a log never lowers what another log or a quest paid, and quests completed before R7.1b keep their XP.  
* 12/27/2026: v0.7. Activities added when finishing yesterday's logout earn buffs and debuffs, and are changed by them, as if logged on time (decided 12/27/2026).  
* 12/29/2026: v0.8. What buffs do for logs on another day, from Round 12 (B-100, proposed).  
* 12/29/2026: v0.9. Decided: from Round 12, yesterday's logs earn buffs and debuffs, and older days don't (B-100, decided 12/29/2026).

## **Early Ideas**

Everything from here on is from the first draft, before the rules above. Where they differ, the rules above win. The status effects (such as \+2 Energy), the Buff Opportunity Board, Wisdom Guides and combinations aren't part of Round 6\.

## **Purpose**

Buffs and Debuffs represent temporary real-world states that influence a player's effectiveness throughout the day.

Rather than providing fictional bonuses, buffs reflect genuine advantages produced by real-world behaviors.

The system exists to help players understand:

* Which actions improve performance  
* Which actions create obstacles  
* How daily choices influence long-term growth

The goal is awareness rather than punishment.

---

# **Core Philosophy**

## **Earned, Not Invented**

Buffs must originate from actions that create real benefits.

Examples:

✅ Sleep improves alertness.

✅ Meditation improves focus.

✅ Exercise increases energy and mood.

✅ Meaningful social interaction improves emotional resilience.

✅ Reflection improves self-awareness.

---

## **No Arbitrary Bonuses**

Avoid systems such as:

❌ Login Bonuses

❌ Daily Reward Chests

❌ Free Stat Increases

❌ Random Power Ups

Questing RL rewards action, not app usage.

---

# **Buff Categories**

---

# **Physical Buffs**

## **Well Rested**

Requirements

Meet sleep goal.

Status Effects

\+2 Energy  
\+1 Focus

Description

> You feel rested and prepared for today's challenges.

---

## **Hydrated**

Requirements

Meet daily hydration goal.

Status Effects

\+1 Clarity

Description

> Mind and body feel refreshed.

---

## **Energized**

Requirements

Morning workout

Status Effects

\+2 Energy  
\+1 Momentum

Description

> Blood is pumping. The day feels easier to begin.

---

## **Recovered**

Requirements

Stretching  
Yoga  
Mobility work

Status Effects

\+1 Comfort

Description

> Your body feels loose and ready for movement.

---

# **Mental Buffs**

## **Focused Mind**

Requirements

Meditation  
Mindfulness  
Breath Work

Status Effects

\+2 Focus

Description

> Your attention feels steady and less scattered.

---

## **Clear Headed**

Requirements

Morning walk  
Journaling  
Quiet reflection

Status Effects

\+1 Clarity  
\+1 Focus

Description

> Today's path appears more obvious.

---

## **Deep Work Ready**

Requirements

Daily Planning Session

Status Effects

\+2 Productivity

Description

> Important work feels easier to begin.

---

# **Emotional Buffs**

## **Grounded**

Requirements

Reflection  
Gratitude Practice  
Journaling

Status Effects

\+2 Stability

Description

> The day's challenges feel easier to navigate.

---

## **Courageous**

Requirements

Face a fear.  
Make a difficult phone call.  
Have an uncomfortable conversation.

Status Effects

\+2 Confidence

Description

> You proved yourself stronger than avoidance.

---

## **Momentum**

Requirements

Complete first meaningful quest.

Status Effects

\+1 Energy  
\+2 Motivation

Description

> Once moving, it is easier to stay moving.

---

# **Social Buffs**

## **Connected**

Requirements

Call family.  
Spend time with loved ones.  
Meaningful social interaction.

Status Effects

\+2 Mood

Description

> You feel supported by those around you.

---

## **Community Supported**

Requirements

Group activity  
Accountability group  
Guild activity

Status Effects

\+1 Confidence  
\+1 Mood

Description

> Progress feels lighter when shared.

---

# **Purpose Buffs**

## **On Mission**

Requirements

Complete Login Ritual  
Choose Main Quest

Status Effects

\+2 Direction

Description

> The day's objectives are clear.

---

# **Debuffs**

Debuffs identify challenges affecting performance.

They exist to create awareness.

They never shame the player.

---

## **Sleep Deprived**

Cause

Miss sleep target.

Status Effects

\-2 Energy  
\-1 Focus

Description

> Fatigue makes today's journey harder.

---

## **Overloaded**

Cause

Too many active quests.

Status Effects

\-2 Clarity

Description

> Too many paths compete for attention.

---

## **Isolated**

Cause

Limited social connection.

Status Effects

\-2 Mood

Description

> Even adventurers travel better with companions.

---

## **Burnout Risk**

Cause

High effort without recovery.

Status Effects

\-2 Energy  
\-1 Motivation

Description

> The flame is burning hotter than it can sustain.

---

# **Wisdom Guides**

## **Purpose**

Every Buff and Debuff can be expanded to reveal additional context.

The goal is to teach the player why certain actions matter.

These explanations are delivered through recurring NPC mentors.

---

## **Example NPC**

### **Loremancer Kren**

Role:

Scholar of forgotten wisdom and behavioral science.

Example Dialogue

For Isolated:

> "Many adventurers underestimate the power of fellowship. Time spent among trusted companions often restores the spirit as surely as rest restores the body. Consider gathering around the hearth with friends or loved ones."

For Focused Mind:

> "A distracted mind wanders many roads but arrives at few destinations. Even a few minutes of intentional stillness can sharpen your attention for challenges ahead."

For Courageous:

> "Bravery is rarely the absence of fear. More often it is taking a step despite it. Every difficult conversation strengthens the adventurer you are becoming."

---

# **Buff Opportunity Board**

During Login, players are shown available buffs.

Example:

Available Buffs  
   
□ Focused Mind  
5 Minute Meditation  
   
□ Hydrated  
Drink 20oz Water  
   
□ Connected  
Call a Loved One  
   
□ Clear Headed  
10 Minute Walk  
   
□ Energized  
Morning Exercise

The player chooses which buffs to pursue.

This creates intentional preparation before beginning the day's adventure.

---

# **Future Feature: Buff Combinations**

## **Adventurer's Morning**

Requirements

Well Rested  
   
Hydrated  
   
Focused Mind  
   
Clear Headed

Combined Effect

\+2 Confidence  
\+2 Focus  
\+2 Mood

Description

> You have started the day with intention, preparation, and clarity.

