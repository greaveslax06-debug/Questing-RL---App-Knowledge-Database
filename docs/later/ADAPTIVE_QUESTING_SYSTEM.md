<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1TTA0hr9dMiWt_K4nnnw3LcYYpwfrNDXAuN9j_Mshojg/edit | Exported 2026-12-28 -->

# **Adaptive Questing System**

**Version: 0.17**

**Status:** Draft

**Last Updated: 12/28/2026**

**Owner:** Travis

**Related:** \[PROGRESSION\]QUEST\_SYSTEM, \[PROGRESSION\]ATTRIBUTES, \[PROGRESSION\]LEVEL\_UNLOCKS, \[PRODUCT\]ACTIVITY\_CATALOG, \[PRODUCT\]CHARACTER\_CREATION

## Purpose

Questing RL should learn from player behavior and present opportunities aligned with demonstrated interests, goals, and emerging identities.

The objective is to create the feeling that the world responds to the player's journey.

Players should gradually receive more opportunities related to activities they pursue and fewer opportunities related to activities they repeatedly ignore.

The system should guide players toward meaningful growth without removing player agency.

This document decides which activities appear on quest cards: interest scores, the draw and eligibility. How quests themselves work (slots, card offers, rerolls, upgrades, timers and rewards) is in \[PROGRESSION\]QUEST\_SYSTEM.

On hold, maybe later (decided 12/27/2026). Players now choose their own quests: they can modify any card, create quests from a skill or an attribute, and reroll 3 times a day for each slot. The app may not need to guess what they like. Interest scores, points, decay, draw groups, the lottery and Hide similar quests aren't built and aren't part of the MVP. The rules in Eligibility first (under Lottery Selection) are in use today: cards come from the player's skill slots first, then the same categories, then the whole catalog. Come back to this if Random cards start to feel irrelevant in real play.

---

# **Core Design Philosophy**

Questing RL should discover who the player is becoming.

The system is not responsible for deciding what a player should care about.

The system is responsible for observing player choices and presenting relevant opportunities.

A player who consistently invests in tennis should naturally encounter more tennis-related opportunities.

A player who repeatedly ignores hygiene challenges should eventually encounter fewer hygiene-related opportunities.

The player's actions shape their adventure.

---

# **Interest Scores**

Interest scores measure demonstrated engagement, not stated interest. They are invisible to the player and decide which quests and activities the app suggests.

Every node of the catalog tree keeps its own score, on four tiers:

* Category, for example Hobbies (5 categories).  
* Specialization, for example Sports (23 specializations).  
* Skill, for example Tennis (41 skills).  
* Activity, for example Tennis practice (137 activity groups, 129 of them active). The Light, Moderate and Heavy versions of an activity share one score, because they describe difficulty, not interest.

Quests are not a separate tier. Quest events count toward the quest's activity. For an Elite quest with several objectives, that's its first objective's activity.

Each score stays between \-100 and \+100, so no score can run away or lock a category out for good (EX-INT-001, EX-INT-002).

# **Interest Score Formula**

## Step 1: Events Update the Node and Every Node Above It

When an event happens on an activity, its points are added to the activity's score and to the scores of its skill, specialization and category. Picking a tennis quest card (+3) adds 3 to Tennis practice, Tennis, Sports and Hobbies.

An event at a higher tier updates only that tier and the tiers above it. Picking Sports as an interest at character creation adds to Sports and Hobbies, not to every sports activity.

## Step 2: Ranking Score

When the app picks quests and activities to suggest, each candidate activity gets a ranking score built from its four tier scores:

**Interest \= 0.4 × Activity \+ 0.3 × Skill \+ 0.2 × Specialization \+ 0.1 × Category**

The weights add up to 1, so the result is a weighted average on the same \-100 to \+100 scale. The activity's own score counts most, and its parent tiers let related activities share in the player's interest. A weighted average is used instead of multiplying the tier scores, because a product becomes 0 when any tier is 0, and two negative tiers would multiply into a positive.

## Points

* Interest picked manually (character creation or settings): \+30, added at the tier picked and the tiers above it.  
* Pick a quest card: \+3. A modified card adds it to the activity the player changed it to, and the original activity gets 0 (decided 12/23/2026).  
* Log an activity: \+3. Only the first log of each activity per day counts, so splitting one session into several logs gains nothing. Logs from finishing a late logout and from Missed Day Entry count the same way.  
* Complete a quest: \+5.  
* Complete a quest chain: \+10.  
* Related skill levels up: \+10, at the skill tier and above.  
* Skill milestone (Levels 5, 10, 25 and 50): \+20, at the skill tier and above. Mastery a skill earns while it isn't in a slot counts for this and for levelling up, as it's earned (decided 12/24/2026).  
* Cards that aren't picked: 0\. Passing on a card isn't a signal either way.  
* Decline a quest upgrade: 0\. The player still took the quest.  
* An Elite quest runs out of time: 0 (decided 12/25/2026).  
* Reroll a quest card: \-3.  
* Drop a quest at any time, or swap away a stale quest (decided 12/14/2026): \-3.  
* Repeated rerolls: 3 rerolls, swaps or drops for the same skill within 30 days add another \-10, at the skill tier and above.  
* Hide similar quests: \-50, at the skill tier and above. This is an option on a quest card. It replaces the card like a reroll and uses one of the slot's rerolls.

Point values and weights are settings, not code, so they can be tuned without a schema change.

# **Interest Decay**

Interests should slowly drift over time.

People change.

New passions emerge.

Old interests fade.

Every 30 days:

Plain Text  
Reduce all Interest Scores by 5%  
 

This allows current behavior to matter more than past behavior.

---

# **Draw Groups**

Each quest card is drawn from one of three groups:

Plain Text  
70% Established Interests  
   
20% Adjacent Interests  
   
10% Discovery Opportunities  
---

## **Established Interests**

Activities with a high ranking score of their own.

Examples:

Plain Text  
Tennis  
   
Fishing  
   
Leadership

The player regularly engages with these activities.

---

## **Adjacent Interests**

Activities with little score of their own that rank well through a parent tier, usually the same skill or specialization as an established interest.

Example:

Player enjoys Tennis.

Possible adjacent suggestions:

Plain Text  
Pickleball  
   
Racquetball  
   
Sports Nutrition  
   
Mobility Training  
---

## **Discovery Opportunities**

Completely new experiences.

Examples:

Plain Text  
Photography  
   
Kayaking  
   
Meditation  
   
Language Learning

These maintain exploration and prevent stagnation.

## Lottery Selection

Quest cards are not simply the highest-scoring activities. Each card is drawn like a lottery: every candidate gets tickets based on its ranking score, so high scores are drawn more often but anything eligible can come up. This keeps offers varied instead of showing the same few activities every day.

* Group first: for each card dealt, the 70/20/10 split above decides which group it is drawn from (established, adjacent or discovery). These are called groups so they aren't confused with the load pools in \[PROGRESSION\]ATTRIBUTES.  
* Tickets: within the established and adjacent groups, each candidate activity gets tickets \= 2^(ranking score ÷ 20). Every 20 points doubles the tickets: a score of 0 gets 1 ticket, 20 gets 2, 40 gets 4, 60 gets 8 and 100 gets 32, while \-40 gets a quarter of a ticket. Low scores are rarely drawn but never shut out.  
* Discovery group: every candidate gets 1 ticket, so new experiences come up at random.  
* Variety: a drawn activity leaves the draw for that offer, and other activities for the same skill have their tickets halved for the rest of it, so one offer doesn't fill up with the same kind of thing.  
* Eligibility first: only activities the player can be offered take part. The activity's skill is in one of the player's skill slots (if those can't fill the offer, other skills in the same categories are used, then the whole catalog; decided 12/02/2026), the activity isn't sleep or a nap (activities that support sleep can be dealt; decided 12/15/2026), the activity can be used for the quest type being dealt (the quest\_types column of the catalog), the player hasn't hidden it, and it isn't already in an active quest or showing on another card. For Standard quest cards in a Random offer, the activity's load pool must also have room today (pool fill under 1, see \[PROGRESSION\]QUEST\_SYSTEM). Elite quest cards skip the room check, and each activity has only one Elite version, so heavier versions never fill an Elite offer (decided 12/25/2026). An attribute offer (\[PROGRESSION\]QUEST\_SYSTEM, Choosing a Quest) draws only from activities that raise the chosen attribute, by the same lottery, and skips the room check too (decided 12/14/2026). A skill offer does the same with activities that train the chosen skill (decided 12/23/2026). When an attribute or skill has too few, heavier versions of the same activities fill the offer, but never for an activity already in an active quest (decided 12/24/2026). An activity marked CHOSEN (the random\_pool column of the catalog) takes part in Random and attribute draws, discovery included, only once the player has chosen it (decided 12/24/2026). What the player can choose with Modify isn't limited by the draw: only sleep, naps and activities already in an active quest or on another card are left out.  
* Not enough candidates: if a group has no eligible activities, the card is drawn from the next group (established, then adjacent, then discovery). If none of them has any, the card is drawn from Recovery activities, which always have room.  
* Rerolls: a rerolled card is drawn again from the same group, leaving out the activity it replaced and every card already showing. How many rerolls a player gets is in \[PROGRESSION\]QUEST\_SYSTEM.  
* Settings: the base (2) and the doubling step (20 points) are settings, so the draw can be made more or less focused later.

Example: in one draw, Tennis practice ranks 50 (about 5.7 tickets), Pickleball games 15 (about 1.7) and Guitar practice 2 (about 1.1). Tennis practice is drawn about two times out of three, not every time.

---

# **Identity Recognition**

Identity titles use mastery XP from the last 90 days instead of interest scores (\[PROGRESSION\]LEVEL\_UNLOCKS, decided 12/28/2026). The rest of this section is on hold. High Interest Scores should eventually influence character identity. Identity titles come from the specialization tier: at Levels 10, 20 and 30 the title follows the player's highest-scoring specialization (titles are on the Titles tab of the \[DATA\_SCHEMAS\]ACTIVITY\_CATALOG spreadsheet).

Example:

Plain Text  
Fishing: 50  
   
Tennis: 45  
   
Leadership: 38

The system may recognize:

Plain Text  
Angler  
   
Athlete  
   
Community Leader

These identities serve as reflections of demonstrated behavior rather than selected labels.

---

# **Design Principle: The World Remembers**

Player choices should matter.

The system should remember:

* What quests the player picks  
* What quests the player completes  
* What skills receive investment  
* What quests the player rerolls or swaps away

The player should gradually feel:

> "This world understands the adventurer I am becoming."

rather than:

> "This app keeps suggesting random tasks."

---

# **Example Scenario**

A player has been playing tennis. Their Tennis practice, Tennis, Sports and Hobbies scores are all 50, and nothing else has a score yet.

* Tennis practice: 0.4 × 50 \+ 0.3 × 50 \+ 0.2 × 50 \+ 0.1 × 50 \= 50\.  
* Pickleball games (shares Sports and Hobbies): 0.2 × 50 \+ 0.1 × 50 \= 15\.  
* Guitar practice (shares only Hobbies): 0.1 × 50 \= 5\.  
* Any Career activity: 0\.

The player then rerolls a guitar quest card (-3). Guitar practice, Guitar and Music drop to \-3, and Hobbies drops to 47\.

* Guitar practice: 0.4 × \-3 \+ 0.3 × \-3 \+ 0.2 × \-3 \+ 0.1 × 47 \= 2.0.  
* Piano practice (shares Music and Hobbies): 0.2 × \-3 \+ 0.1 × 47 \= 4.1.  
* Pickleball games: 0.2 × 50 \+ 0.1 × 47 \= 14.7.

Suggestions lean toward tennis first, then other sports, and away from music in general, without ruling music out.

---

## **Design Goal**

The player should never feel managed.

The player should feel discovered.

> Questing RL is not assigning a life.

> Questing RL is helping reveal the one the player is already pursuing.

## Change Log

* 11/24/2026: Interest scores now kept on four tiers (category, specialization, skill, activity). Events update the node and every node above it. Ranking uses a weighted average of the four tiers (0.4, 0.3, 0.2, 0.1). Scores stay between \-100 and \+100. New points: interest picked manually \+30, activity logged \+3. Accept changed from \+2 to \+3 and decline from \-2 to \-3. Example scenario rewritten.  
* 11/24/2026: Lottery selection added. Quests are drawn with tickets \= 2^(ranking score ÷ 20\) inside the 70/20/10 pools, with variety rules, instead of always offering the highest scores.  
* 11/29/2026: v0.2. Brought in line with \[PROGRESSION\]QUEST\_SYSTEM. Points now use card picks, rerolls and swaps instead of accepting, declining and saving. The 70/20/10 split is now called draw groups, so it isn't confused with load pools. Eligibility now checks the quest type, active quests and cards already showing, plus the load pool room check for Standard quest cards. The Level 11 daily reroll is replaced by card rerolls. Version and status lines added.  
* 12/03/2026: v0.3. Eligibility falls back to other skills in the same categories, then the whole catalog, when slotted skills can't fill an offer. Sleep skill activities are never eligible.  
* 12/14/2026: v0.4. Dropping a quest costs 3 interest, like a swap, and counts toward repeated rerolls. An attribute offer draws only from that attribute's activities and skips the room check.  
* 12/14/2026: v0.5. Swapping away a stale quest costs 3 interest, the same as a drop, and the daily new-day choice is retired (decided 12/14/2026).  
* 12/15/2026: v0.6. Only sleep and naps are left out of the draw; activities that support sleep, such as morning light, can be dealt (decided 12/15/2026).  
* 12/15/2026: v0.7. Catalog counts updated for B-061: 39 skills and 134 activity groups.  
* 12/15/2026: v0.8. 135 activity groups, now that the sauna is its own activity.  
* 12/15/2026: v0.9. 133 of the 135 activity groups are active, now that Sleep and Water on waking are retired.  
* 12/24/2026: v0.10. Offers can come from a skill as well as an attribute, and a modified card counts toward the activity it was changed to (decided 12/23/2026). Activities marked CHOSEN join the draw once the player has chosen them, and Physical therapy brings the catalog to 136 activity groups (decided 12/24/2026).  
* 12/24/2026: v0.11. Mastery earned while a skill isn't in a slot counts toward interest as it's earned (decided 12/24/2026). Skill count corrected to 41\.  
* 12/24/2026: v0.12. When an attribute or skill has too few activities, heavier versions never come from an activity already in an active quest (decided 12/24/2026).  
* 12/25/2026: v0.13. Catalog count updated for the food trim (B-082): 128 active activity groups.  
* 12/25/2026: v0.14. An Elite quest that runs out of time costs no interest, and Elite offers are never filled with heavier versions (decided 12/25/2026).  
* 12/27/2026: v0.15. On hold, maybe later (decided 12/27/2026).  
* 12/27/2026: v0.16. Catalog count updated for Boxing (B-087): 129 active activity groups.  
* 12/28/2026: v0.17. Identity titles no longer use interest scores (decided 12/28/2026).