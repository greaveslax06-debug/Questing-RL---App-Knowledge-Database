<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1pOjtq7H4UfIIJmSu9TQKVjxNTFXsmGrOS-met8_5pHw/edit | Exported 2026-12-12 -->

# **Quest System**

**Version: 0.4**  
**Status:** Draft  
**Last Updated: 12/12/2026**  
**Owner:** Travis  
**Related:** \[PROGRESSION\]LEVEL\_UNLOCKS, \[PROGRESSION\]ADAPTIVE\_QUESTING\_SYSTEM, \[PROGRESSION\]ATTRIBUTES, \[PROGRESSION\]XP\_TABLES, \[PRODUCT\]ACTIVITY\_CATALOG, \[PRODUCT\]LOGOUT\_RITUAL, \[QA\]EXPLOIT\_AND\_ABUSE\_CHECKLIST

## **Purpose**

This is the single source of truth for how quests work: what a quest is, the slots that hold quests, how the player chooses a quest, how a quest runs and what it gives.  
Two other documents own the rest:

> * **Which activities appear on the cards** (interest scores, the draw and eligibility): \[PROGRESSION\]ADAPTIVE\_QUESTING\_SYSTEM.  
> * **How many slots a player has at each level** and the upgrade odds: \[PROGRESSION\]LEVEL\_UNLOCKS.

Quests are an organization tool. They give the player a clear next action, and they grow with the player: a new player tracks one quest at a time, and leveling adds slots, choices and harder kinds of quest (Core Design Principle \#3, Leveling Unlocks Depth). Quests should push the player toward growth they still have room for, not toward more of what they've already done enough of today.

## **Quest Types**

| Type | What it asks | Timer | Slots | Unlocks | Base XP |
| :---- | :---- | :---- | :---- | :---- | :---- |
| Standard quest | One activity, one target. For example, "Walk for 15 minutes." | None. It stays until it's completed or swapped. | Standard slots: 1 at Level 1, one more every 3 levels (11 at Level 30\) | Level 1 | 10 to 25 |
| Elite quest | One bigger activity, or a set number of sessions of a smaller one. Upgrades add related activities. | 7 days from when it's picked | Elite slots: 1 at Level 5, 2 at Level 20 | Level 5 | 50 to 150 |

**Milestone quests** (goals that take weeks or months) are a later phase and are not part of the MVP.

## **What a Quest Is**

Every quest has two parts:

> * **Flavor text:** one or two lines in the voice of the category's mentor that frame the request. For example, Ranger Vale: "The trail won't walk itself, adventurer."  
> * **Objectives:** what the player has to do. Each objective is one activity from the catalog, at a set version (Light, Moderate or Heavy), with a target amount in that activity's unit. For example, "Walk for 15 minutes" is the Short walk (FIT\_WALK\_L) with a target of 15 minutes.

A quest's category and skill come from its first objective's activity. They're never set separately, so they can't disagree with the activity.  
In the MVP, flavor text comes from a set of written lines for each mentor, kept on the MentorLines tab of the \[DATA\_SCHEMAS\]ACTIVITY\_CATALOG spreadsheet. The objective is shown separately on the card, so lines don't need the activity or target filled in. Each card picks a line at random for its category. The final lines, 10 per mentor, were decided 12/04/2026, and the Hobbies mentor is Bard Wren (\[PROGRESSION\]LIFE\_CATEGORIES, Mentor Voices). Lines still marked PLACEHOLDER are kept only for cards already dealt. AI-written flavor text is post-MVP.

### **Standard quests**

> * Exactly one objective.  
> * Built on the activity's Light version, with the version's default amount as the target. Upgrades make it heavier (see Upgrades). Activities of the Sleep skill are never dealt as quests (decided 12/02/2026, see \[PROGRESSION\]SLEEP\_SYSTEM).

### **Elite quests**

An Elite quest is something too big for a Standard quest. It comes in two shapes:

> * **One big activity:** a single session that's already a project. For example, "Go on an overnight camping trip this week" (HOB\_CAMP\_M).  
> * **Repeated sessions:** several sessions of a Standard-sized activity across the 7 days. For example, "Complete 3 gym sessions this week." A session is a day: it counts once that day's qualifying logs add up to the version's default amount, and only one session counts per day (see Quest Progress).

Which activities can be Standard quests, Elite quests or both, and the Elite target for each, are set in the catalog spreadsheet (new columns, see Data Needed). Some activities only make sense as Elite quests, for example a multi-day camping trip.

## **Quest Slots**

> * A slot holds one quest. There are two kinds of slot, and each kind only holds its own kind of quest:  
  * **Standard slots:** 1 \+ floor(level ÷ 3). 1 at Level 1, 2 at Level 3, 3 at Level 6, and so on to 11 at Level 30\.  
  * **Elite slots:** 1 from Level 5 and 2 from Level 20\.  
> * An empty slot always has an offer waiting (see Choosing a Quest).  
> * Slots are never taken away.  
> * The full schedule is in \[PROGRESSION\]LEVEL\_UNLOCKS.

## **Choosing a Quest**

Choosing a quest works like choosing a hero in Hearthstone Battlegrounds: the player is shown a few cards and picks one.

> * **Cards:** when a slot is empty, the player is dealt 3 quest cards for it. From Level 11, they're dealt 4\.  
> * **What a card shows:** the flavor text, the objective, the category and skill, and the XP reward. XP is rolled when the card is dealt (see Rewards), so the card shows the exact amount.  
> * **Rerolls:** before picking, the player can reroll any card once, replacing it with a new one. From Level 20, each card can be rerolled twice. A new card never repeats the activity it replaced or a card already showing. If there's nothing new to deal, the reroll is refused with a prompt to pick one of the cards, and the card keeps its reroll (decided 12/02/2026).  
> * **Picking:** the player picks one card and it fills the slot. The other cards are discarded.  
> * **Upgrade roll:** right after the pick, the server may offer an upgrade (see Upgrades). Upgrades are never shown on the cards.  
> * **Leaving and coming back:** the offer is saved on the server. Closing the app and opening it again shows the same cards with the same rerolls left. The player can leave a slot empty as long as they like.  
> * After a quest is completed, its activity is skipped in that slot's next offer, so cards feel fresh (decided 12/03/2026).  
> * A card for a skill that isn't in one of the player's slots shows the skill's name, which nudges the player toward slotting it (decided 12/03/2026).  
> * **Several empty slots:** each slot gets its own offer. Activities already in the player's active quests, or showing in another open offer, aren't dealt again.  
> * Hide similar quests: a card can be marked "hide similar quests". This replaces the card like a reroll, uses that card's reroll and strongly lowers interest in that skill (see \[PROGRESSION\]ADAPTIVE\_QUESTING\_SYSTEM).  
> * **Elite slots** work the same way, with Elite quest cards.

Which activities are dealt, and how often, is decided by the draw in \[PROGRESSION\]ADAPTIVE\_QUESTING\_SYSTEM. That includes the room check: a Standard quest card isn't dealt for a load pool that's already full for the day (see Diminishing Returns).

## **Upgrades**

From Level 10, the server rolls once right after the player picks a quest, using the odds in \[PROGRESSION\]LEVEL\_UNLOCKS. If the roll gives an upgrade, the player can accept it or keep the quest as it was. Declining an upgrade costs nothing.

| Rarity | Color | Standard quest | Elite quest | Character XP |
| :---- | :---- | :---- | :---- | :---- |
| Common | Grey | Light version, default target | The base objective | ×1 |
| Uncommon | Green | Moderate version | Base objective plus 1 related activity | ×1.5 |
| Rare | Blue | Heavy version | Base objective plus 2 related activities | ×2 |
| Epic | Purple | Heavy version, double target | Base objective plus 2 related activities, each one version heavier | ×3 |

> * **Related activities** are listed for each Elite activity in the catalog spreadsheet. For example, an overnight camping trip could add a hike, a fishing session or building a campfire.  
> * Each related activity added by an upgrade is one session of its Light version at the default amount, or one version heavier at Epic. "One version heavier" means Light becomes Moderate and Moderate becomes Heavy. Heavy stays Heavy.  
> * An upgraded quest still uses one slot.  
> * Upgrades never multiply currency (currency is a later phase).  
> * Post-MVP, Rare and Epic upgrades also check readiness (see \[PROGRESSION\]ATTRIBUTES).

## **Running a Quest**

> * **Progress:** logs count toward active quests, whether they're made during the day or in the logout log. One real-world action is logged once (\[PRODUCT\]ACTIVITY\_CATALOG). Which logs count, and how they add up, is in Quest Progress below.  
> * **Standard quests have no timer.** A quest stays in its slot until it's completed or swapped.  
> * **New-day choice:** at the player's first login of each game day (in their time zone, see \[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES), every unfinished quest is shown with two options: keep it or swap it. Swapping drops the quest, and its progress, and deals a new offer for that slot. Quests can only be swapped at the new-day choice, which stops a player from swapping again and again to fish for better cards. The choice covers quests picked before the current game day began; a quest picked today waits until tomorrow, and a quest left without an answer is kept. It doesn't block anything: logging and picking still work while it waits, and logs keep counting toward a quest until it's swapped (decided 12/02/2026).  
> * **Elite quest timer:** 7 days from the pick, shown as days left. If it runs out, the quest ends with no penalty and the slot deals a new offer. Elite quests can also be swapped at the new-day choice.  
> * **Completion:** when every objective reaches its target, the server completes the quest, grants the rewards and deals a new offer for that slot in the same step.  
> * **No daily limit on quests.** A player can complete as many quests in a day as they like. Diminishing returns and the room check keep extra quests pointed at areas with room to grow.  
> * **Finishing yesterday's logout** (post-MVP): activities logged count toward the quests that were active that day. Missed Day Entry never counts toward quests. See \[PRODUCT\]LOGOUT\_RITUAL.

## Quest Progress

Logs add up toward a quest, so a player who comes up short can finish the job later. For example, a player who leaves the gym 15 minutes early can finish a 30-minute gym quest with a 15-minute Light kettlebell workout at home.  
Which logs count toward an objective:

> * **Same activity:** any log of the objective's activity counts. If the activity's versions differ by amount (versions\_differ\_by is AMOUNT in the catalog), any version counts and its full amount is added. If the versions are different actions (KIND), only a log of the same version or a heavier one counts. For example, "Give a presentation" counts toward a "Share an update in a meeting" objective, but not the other way round.  
> * **Other activities for the same skill:** a log of a different activity counts only when it trains the same skill, uses the same time unit (minutes or hours), and has an intensity\_score at least as high as the objective's version. A Light kettlebell workout (intensity 6\) counts toward a Light gym quest (intensity 6), but not toward a Moderate one (intensity 7). A walk doesn't count toward a run quest, and processing the inbox doesn't count toward a deep work quest.  
> * **Counts, reps, pages and liters:** activities measured this way only count toward objectives for the same activity, because amounts of different activities in these units can't be compared.

Rules:

> * **Only logs after the pick count.** Logs made before the quest was picked don't count, even earlier the same day.  
> * **Extra is dropped.** Amounts beyond the target don't carry over to the next quest.  
> * **Splitting is allowed.** An Epic "120-minute long walk" can be done as four 30-minute walks. It's still two hours of walking.  
> * **One log can count toward several quests.** A log counts toward every active objective it qualifies for, for example a Standard stretching quest and the stretching objective of an upgraded Elite quest. Cards are never dealt for an activity already in an active quest, so this only happens through Elite related activities.  
> * **Elite sessions are days.** In a repeated-sessions Elite quest, a day counts as a session once that day's qualifying logs add up to the base version's default amount, and only one session counts per day. "Complete 3 gym sessions this week" means three separate days.  
> * **No farming.** Splitting work into small logs gains nothing. The limit of 2 rewarded logs per activity per day, the daily cap on character XP from activities, and the one interest bump per activity per day still apply (\[PRODUCT\]ACTIVITY\_CATALOG).

## **Rewards**

> * **Character XP:** rolled when the card is dealt, at random within the type's range (Standard 10 to 25, Elite 50 to 150). Rerolling a card rolls its XP again.  
> * **Order of multipliers** at completion: base XP × rarity multiplier × diminishing return multiplier, then active buffs (total buff bonus capped at \+25%, see the Effects tab of the catalog spreadsheet). Rounded to the nearest whole number.  
> * **Activity rewards:** the activity logs that progress a quest give their own normal rewards (character XP, skill XP, attribute points and buffs), the same as any other log. Completing the quest adds the quest reward on top, the same way killing the last monster in a kill quest gives monster XP and quest XP.  
> * **Skill XP from the quest itself:** none. Completing a quest gives character XP only. Skill XP and attribute points come from the activity logs that progress it, so a 30-minute gym session gives the same Strength whether or not it's part of a quest (decided 11/29/2026).  
> * **Achievements and interest scores** update on completion. Interest points for picks, rerolls, swaps and completions are in \[PROGRESSION\]ADAPTIVE\_QUESTING\_SYSTEM.  
> * All XP from one completion, including any achievement it unlocks, is added before the level-up check (\[PROGRESSION\]XP\_TABLES).

## **Diminishing Returns**

Real effort has diminishing returns. A gym session followed by a tennis match trains two different attributes (Strength and Dexterity), but both tire the same body. Quests follow the same pattern, using the load pools in \[PROGRESSION\]ATTRIBUTES:

> * **Physical:** Strength, Endurance and Dexterity.  
> * **Mental:** Knowledge, Focus and Charisma.  
> * **Recovery:** Vitality. Never full and never reduced. While Vitality is on hold (decided 12/12/2026), this pool holds the activities mapped to Vitality (\[PROGRESSION\]ATTRIBUTES).

**Pool fill** is the day's load in that pool divided by the pool's optimal load (definitions in \[PROGRESSION\]ATTRIBUTES). When a quest completes, its XP multiplier comes from its pool's fill at that moment, leaving out the load from the logs that counted toward this quest. Only other effort that day lowers the payout, so finishing a quest in two logs pays the same as finishing it in one:

| Pool fill | Quest XP |
| :---- | :---- |
| Under 1 | 100% |
| 1 to under 2 | 50% |
| 2 to under 3 | 25% |
| 3 or more | 10% |

> * There's no hard cap. The 10% floor means a quest always gives something.  
> * Quest XP is set when the quest completes. A later correction that changes that day's load doesn't change what the quest paid (decided 12/12/2026).  
> * The same multiplier applies to character and skill XP from activity logs (see \[PRODUCT\]ACTIVITY\_CATALOG). The per-activity limit of 2 rewarded logs a day and the 15 XP daily cap on character XP from activities stay in place.  
> * Attribute points aren't affected. They follow their own daily credit rules in \[PROGRESSION\]ATTRIBUTES.  
> * **Room check:** once a pool's fill reaches 1, Standard quest cards for that pool aren't dealt for the rest of the day, so new offers point the player toward areas with room left. Elite quest cards ignore the room check, because Elite quests run over 7 days. It runs before the card order (slotted skills, then the same categories, then the whole catalog) and on rerolls too, using the load of the day the cards are dealt on. Cards already dealt stay, even if their pool fills afterward. The Recovery pool never fills, so an offer can always be filled (decided 12/12/2026).  
> * The pools, the fill bands and the multipliers are settings, so they can be tuned without a code change.

**Example:** a Level 3 player has two Standard slots, and their Physical pool has an optimal load of 1\.

> * A 30-minute Light gym session completes a Standard quest. Fill before the log: 0, so the quest pays 100%. The session's load is 1, so the fill is now 1\.  
> * Physical cards stop being dealt for the day. The next offer leans toward Mental and Recovery activities, such as studying or meditation.  
> * If the player already had a tennis quest in another slot and finishes it with an hour of tennis practice (load 2), the fill before the log is 1, so that quest pays 50%. The fill is now 3, and any further physical quest that day pays 10%.

## **Server Rules**

> * The server deals the cards, rolls XP and upgrades, and stores them. The client only sends choices ("reroll card 1", "pick card 2", "keep" or "swap").  
> * Each slot has at most one open offer. Rerolls left are counted on the server.  
> * Completing a quest, granting rewards and dealing the next offer happen in one database transaction.  
> * The new-day choice happens once per slot per game day, by the server's clock in the player's time zone (\[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES).  
> * Exploit cases: \[QA\]EXPLOIT\_AND\_ABUSE\_CHECKLIST, section 1 (to be updated for card offers).

## **Data Needed**

To be applied to schema.prisma and the catalog spreadsheet in a follow-up step.

> * **QuestType:** STANDARD and ELITE. MILESTONE stays out until its later phase.  
> * **QuestRarity:** COMMON, UNCOMMON, RARE and EPIC. The grey tier is renamed from Standard to Common, so "Standard" only ever means the quest type.  
> * **New QuestObjective:** quest, activity, target amount, and for repeated-session objectives the number of sessions. A Standard quest has one, an upgraded Elite quest up to three. Quest: remove skillXpReward, since quests give character XP only.  
> * **New QuestOffer and QuestOfferCard:** the user, slot type and index, the cards dealt (activity, rolled XP, flavor text), rerolls used per card, and the card picked.  
> * **UserQuest:** slot type and slot index, and expiresAt for Elite quests. Remove questDate and the SAVED and DECLINED statuses (rerolls replace declining). Add SWAPPED.  
> * **User:** remove lastRerollDate (the Level 11 daily reroll is replaced by card rerolls). Add the date of the last new-day choice.  
> * **Catalog spreadsheet, new columns:** quest\_types (STANDARD, ELITE or both), elite\_target (for example "1 session" or "3 sessions"), and related\_activities (activity groups an Elite upgrade can add), plus versions\_differ\_by (AMOUNT or KIND, calculated from the default amounts).

## **MVP Scope**

> * **MVP:** Standard and Elite quests, separate Standard and Elite slots, card offers with rerolls, the 4th card at Level 11 and the second reroll at Level 20, upgrades after the pick, the new-day choice, the Elite 7-day timer, diminishing returns and the room check.  
> * **Post-MVP:** Milestone quests, quest chains (Level 19), custom quests (Level 22), the Mentor's Trial (Level 25), AI-written flavor text and readiness checks on upgrades.

## **Open Decisions**

> * **Skill XP from completing a quest:** decided 11/29/2026. A quest gives character XP only. See Rewards.  
> * **Which logs count toward an objective:** decided 11/30/2026. See Quest Progress.  
> * **Catalog columns:** quest\_types, elite\_target and related\_activities were filled in on 11/29/2026 as a first draft for review. Some related activities don't exist yet (for example, "Build a campfire").  
> * **Tuning:** the fill bands, the multipliers and the 10% floor are first estimates.  
> * **Pacing:** with one starting slot, refills on completion and no daily quest limit, the "about 650 XP a week" pacing in \[PROGRESSION\]XP\_TABLES needs remodeling.

## **Change Log**

> * 11/29/2026: v0.1 created. Standard and Elite quests replace Daily and Weekly quests. Milestone quests moved to a later phase. Separate Standard slots (1 at Level 1, one more every 3 levels) and Elite slots (Level 5 and Level 20). Hearthstone-style card offers: 3 cards, 4 from Level 11, one reroll per card, two from Level 20\. Upgrades are rolled after the pick: heavier versions for Standard quests, related activities for Elite quests. Quests stay until completed or swapped at the new-day choice, and Elite quests expire after 7 days. Diminishing returns and the room check use load pools. The grey rarity is renamed Common.  
> * 11/30/2026: Quest Progress added. Logs add up toward a quest. Any version of the same activity counts when versions differ by amount, and the same or a heavier version when they're different actions. Other activities count when they train the same skill, use the same time unit and are at least as intense. Only logs after the pick count, extra is dropped, and an Elite session is one day. Diminishing returns now leave out the quest's own logs. Quests give character XP only, and skill XP comes from the logs (decided 11/29/2026).  
> * 12/03/2026: v0.2. No Sleep skill activity is ever dealt as a quest. Flavor text comes from the MentorLines tab (placeholders, added 12/01/2026).  
> * 12/03/2026: Rerolls with nothing new are refused and kept. A completed quest's activity is skipped in the slot's next offer. Cards for unslotted skills show the skill name. New-day choice covers quests picked before today and doesn't block play.  
> * 12/04/2026: v0.3. Final flavor lines decided: 10 per mentor, marked FINAL on the MentorLines tab. The Hobbies mentor is Bard Wren. The flavor text open decision is closed.  
> * 12/12/2026: v0.4. Quest XP is set at completion and doesn't change with later corrections. The room check runs before the card order and on rerolls, uses the day the cards are dealt on, and leaves cards already dealt. The Recovery pool holds Vitality's activities while Vitality is on hold.