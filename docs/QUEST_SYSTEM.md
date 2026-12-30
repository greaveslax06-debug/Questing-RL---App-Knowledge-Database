<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1pOjtq7H4UfIIJmSu9TQKVjxNTFXsmGrOS-met8_5pHw/edit | Exported 2026-12-30 -->

# **Quest System**

**Version: 0.31**  
**Status:** Draft  
**Last Updated: 12/29/2026**  
**Owner:** Travis  
**Related:** \[PROGRESSION\]LEVEL\_UNLOCKS, \[PROGRESSION\]ADAPTIVE\_QUESTING\_SYSTEM, \[PROGRESSION\]ATTRIBUTES, \[PROGRESSION\]XP\_TABLES, \[PRODUCT\]ACTIVITY\_CATALOG, \[PRODUCT\]LOGOUT\_RITUAL, \[QA\]EXPLOIT\_AND\_ABUSE\_CHECKLIST

## **Purpose**

This is the single source of truth for how quests work: what a quest is, the slots that hold quests, how the player chooses a quest, how a quest runs and what it gives.  
Two other documents own the rest:

> * **Which activities appear on the cards** (interest scores, the draw and eligibility): \[PROGRESSION\]ADAPTIVE\_QUESTING\_SYSTEM. Interest scores are on hold, so the interest costs and points in this document aren't in use. Eligibility is (decided 12/27/2026).  
> * **How many slots a player has at each level** and the upgrade odds: \[PROGRESSION\]LEVEL\_UNLOCKS.

Quests are an organization tool. They give the player a clear next action, and they grow with the player: a new player tracks one quest at a time, and leveling adds slots, choices and harder kinds of quest (Core Design Principle \#3, Leveling Unlocks Depth). Quests should push the player toward growth they still have room for, not toward more of what they've already done enough of today.

## **Quest Types**

| Type | What it asks | Timer | Slots | Unlocks | Base XP |
| :---- | :---- | :---- | :---- | :---- | :---- |
| Standard quest | One activity, one target. For example, "Walk for 15 minutes." | None. It stays until it's completed, swapped or dropped. | Standard slots: 1 at Level 1, one more every 3 levels (11 at Level 30\) | Level 1 | 10 to 25 |
| Elite quest | One bigger activity, or a set number of sessions of a smaller one. Upgrades add related activities. | 7 days. It ends when the 7th day after the pick closes | Elite slots: 1 at Level 5, 2 at Level 20 | Level 5 | 50 to 150 |

**Milestone quests** (goals that take weeks or months) are a later phase and are not part of the MVP.

## **What a Quest Is**

Every quest has two parts:

> * **Flavor text:** one or two lines in the voice of the category's mentor that frame the request. For example, Ranger Vale: "The trail won't walk itself, adventurer."  
> * **Objectives:** what the player has to do. Each objective is one activity from the catalog, at a set version (Light, Moderate or Heavy), with a target amount in that activity's unit. For example, "Walk for 15 minutes" is Walk \- Short walk (FIT\_WALK\_L) with a target of 15 minutes. The player sees only what to do and how much. Light, Moderate and Heavy stay behind the scenes (B-084, decided 12/26/2026).

A quest's category and skill come from its first objective's activity. They're never set separately, so they can't disagree with the activity.  
In the MVP, flavor text comes from a set of written lines for each mentor, kept on the MentorLines tab of the \[DATA\_SCHEMAS\]ACTIVITY\_CATALOG spreadsheet. The objective is shown separately on the card, so lines don't need the activity or target filled in. Each card picks a line at random for its category. The final lines, 10 per mentor, were decided 12/04/2026, and the Hobbies mentor is Bard Wren (\[PROGRESSION\]LIFE\_CATEGORIES, Mentor Voices). Lines still marked PLACEHOLDER are kept only for cards already dealt. AI-written flavor text is post-MVP.

### **Standard quests**

> * Exactly one objective.  
> * Built on the activity's Light version, with the version's default amount as the target. Upgrades make it heavier (see Upgrades), and the player can change the activity and the target before picking the card (see Choosing a Quest). Sleep and naps are never dealt as quests (decided 12/02/2026); activities that support sleep, such as morning light, can be (decided 12/15/2026, see \[PROGRESSION\]SLEEP\_SYSTEM).

### **Elite quests**

An Elite quest is something too big for a Standard quest. It comes in three shapes:

> * **One big activity:** a single big session, done in one day. For example, "Go on an overnight camping trip this week" (HOB\_CAMP\_M).  
> * **Project:** one big activity whose time adds up over the 7 days. For example, "Finish a painting" (120 minutes) can be done over several evenings. Any version of the activity adds its full amount, even when its versions count separately everywhere else (decided 12/25/2026).  
> * **Repeated sessions:** several sessions of a Standard-sized activity across the 7 days. For example, "Complete 3 gym sessions this week." A session is a day: it counts once that day's qualifying logs add up to the version's default amount, and only one session counts per day (see Quest Progress).

Which activities can be Standard quests, Elite quests or both, and the Elite target for each, are set in the catalog spreadsheet (new columns, see Data Needed). Some activities only make sense as Elite quests, for example a multi-day camping trip. Each activity has only one Elite version, and its target is "1 session", "1 project" or a number of sessions. 113 activities can be Elite quests; the Sleep and Recovery skills have none (decided 12/25/2026).

## **Quest Slots**

> * A slot holds one quest. There are two kinds of slot, and each kind only holds its own kind of quest:  
  * **Standard slots:** 1 \+ floor(level ÷ 3). 1 at Level 1, 2 at Level 3, 3 at Level 6, and so on to 11 at Level 30\.  
  * **Elite slots:** 1 from Level 5 and 2 from Level 20\.  
> * An empty slot always has cards to choose from, except an Elite slot in its 3-day wait after a completed quest (see Choosing a Quest).  
> * Slots are never taken away.  
> * The full schedule is in \[PROGRESSION\]LEVEL\_UNLOCKS.

## **Choosing a Quest**

Choosing a quest works like choosing a hero in Hearthstone Battlegrounds: the player is shown a few cards and picks one. Every card is also a starting point, because the player can change it until it's the quest they want (decided 12/23/2026).

### **Getting cards**

* **Fresh quests:** the first time the player opens the quest log on a new game day with cards from an earlier day in an open slot, it asks "Want fresh quests for today?" Yes replaces those cards and leaves any cards dealt today. This includes cards from an attribute or a skill, and their new cards come from the same attribute or skill (decided 12/24/2026). No keeps the cards already there, with any changes made to them. Active quests aren't touched either way. The question is asked once per game day. If every open card was dealt today, it isn't asked (decided 12/24/2026). This replaces dealing every open offer again automatically (decided 12/23/2026).  
* **Random cards:** an open slot gets 3 cards from the usual draw, which steers toward balance. From Level 11, it gets 4\. Offers already open at Level 11 keep 3 cards until new ones are dealt (decided 12/25/2026). A slot that opens during the day gets its cards straight away.  
* **Activities that wait to be chosen:** some activities only suit some players, because they need certain gear, a place, other people or a particular life situation. Physical therapy, golf and exam prep are examples. They aren't dealt as Random or attribute cards until the player has chosen them once, and from then on they join the draw. Choosing means changing a card into the activity and picking it, logging it, or putting its skill in a slot. Earlier logs count. Skill cards can always deal them, because tapping the skill is a choice (decided 12/24/2026). The list is the random\_pool column of the catalog spreadsheet (see \[PRODUCT\]ACTIVITY\_CATALOG).  
* **From an attribute or skill:** from Level 2, tapping an attribute or a skill on the character sheet offers "Create a quest for Strength" or "Create a quest for Tennis". It deals 3 random cards (4 from Level 11\) from activities that raise that attribute (one of the six built ones) or train that skill. Attribute cards pay the same rolled XP as Random cards. Skill cards pay a flat 10 XP, or 50 XP for an Elite card, because the player has already chosen what to work on (decided 12/24/2026, Elite decided 12/25/2026). Both can be modified and rerolled like any others, and rerolls draw from the same attribute or skill. The cards are for the first open slot of their kind. When a Standard and an Elite slot are both open, the player chooses which kind of quest to create (decided 12/25/2026). When only one kind is open, the app offers just that kind, and an Elite slot in its 3-day wait isn't open. With no slot open, it offers a Standard quest and says the quest log is full (as built in R7.3). They stay from day to day, with any changes made to them, until they're picked, discarded or replaced, and tapping the same attribute or skill again shows the cards already there (decided 12/24/2026).  
* **Few activities:** when a skill or attribute has fewer activities to deal than cards, heavier versions fill the offer. Tennis deals Hit against a wall, Practice and Match. An activity already in an active quest isn't dealt in any version. If that leaves a skill with nothing to deal, the app says there's already a quest for it (decided 12/24/2026). Each activity has only one Elite version, so an Elite offer is never filled with other versions: a skill with one Elite activity, such as Guitar, deals one Elite card. A skill with no Standard quests, such as Camping, offers to create a quest only while an Elite slot is open (decided 12/25/2026). An Elite offer from an attribute or a skill deals activities that are on no other card first, then ones that show only on a Standard card. Once one of the two is picked, the other can't be. Random Elite cards never repeat an activity on show (decided 12/25/2026). When a skill's only Elite activity is already on an open Elite card, the app says so and links to the quest log (as built in R7.3).  
* **No open slot:** a "Quest log full" message takes the player to the quest log, where they can complete or drop a quest (decided 12/14/2026).

### **What a card shows**

* The flavor text, what to do, a counter such as "0 / 30", the category and skill, the XP reward and, for an activity with real physical risk, its short safety note (B-062, decided 12/15/2026). XP is rolled when the card is dealt (see Rewards), so the card shows the exact amount.  
* What to do is the activity and the amount: "Run for 30 minutes". Activities counted in units show the number ("Water: 6 cups"), and activities whose versions are different actions name the action ("Golf \- Driving range for 45 minutes"). No card, quest or upgrade offer shows a Light, Moderate or Heavy tag (B-084, decided 12/26/2026). An action done once is only its name ("Networking \- Send a message"), and Elite quests also say "3 sessions, one a day", "In one day" or "Adds up across days" (as built in R7.3b).  
* A card for a skill that isn't in one of the player's slots shows the skill's name, which nudges the player toward slotting it (decided 12/03/2026).  
* **Sealed cards:** a player who said an injury or health condition limits their exercise can't accept a Heavy version of a physical activity. The card is still dealt, but it's greyed out with a small seal and a note: "Your body comes first, adventurer. This heavy trial stays sealed for now. Reroll it, change it to something lighter, or update your answer in Settings." (decided 12/24/2026).  
* The seal follows the card's current version, so changing any card into a Heavy physical version seals it, and changing a sealed card to a lighter one opens it. Raising a target can seal a card too: a run raised to 60 minutes is Heavy (decided 12/26/2026). Physical activities are the Fitness category, the Sports specialization, and anything that trains Strength or Endurance.

### **Modifying a card**

* From Level 2, every card has a Modify button. The player can change the activity and the target, as many times as they like, until they pick the card (decided 12/23/2026).  
* Activities can be found by attribute, by skill (any skill, slotted or not) or by search. Any active catalog activity can be used except sleep and naps, and activities already in an active quest or on another open card.  
* Changing the activity fills in its smallest usual amount (the Light version's default) as the target. The target can be raised up to the activity's maximum amount per log (decided 12/24/2026), but not set below that smallest amount.  
* The target picks the version, the same way the amount does for logs: a run raised from 15 to 60 minutes becomes the Heavy version (decided 12/26/2026, replacing the rule that raising the target never changes the version).  
* When an activity's versions are different actions, such as golf, the player also picks which one to do. The target starts at that one's default amount and can't go below it.  
* **Elite cards:** Modify changes only the activity, to any other activity that can be an Elite quest. The version and target come from the catalog and can't be changed (decided 12/25/2026).  
* Any change drops the card's XP to a flat 10 (50 for an Elite card), and the card shows it straight away: "18 XP" crossed out, then "10 XP". A "Reset card" button brings back the original quest and its XP. If the change moves the card to another category, it gets a new line from that category's mentor, and Reset card brings back the original line (decided 12/24/2026).  
* Modifying uses no reroll and costs no interest. An activity can be used for one modified quest per game day, Standard and Elite counted together, and it counts when the card is picked (decided 12/24/2026, Elite decided 12/25/2026).  
* If the new activity's load pool is already full today, the card says the quest will pay less.  
* Once a card is picked, the quest can't be modified. It can be dropped.

### **Rerolling a card**

* Each open slot has 3 rerolls per game day, to use on any of its cards (decided 12/24/2026). Each reroll replaces one card with a new one, and the same card can be rerolled again. Cards from an attribute or a skill use the rerolls of the open slot they would fill. The count starts over at the new day, not when the slot gets new cards.  
* A new card never repeats the quest it replaced or a card already showing. If there's nothing new to deal, the reroll is refused with a prompt to pick or modify a card, and it isn't used up (decided 12/02/2026).  
* **Hide similar quests:** on hold with interest scores (decided 12/27/2026). A card can be marked "hide similar quests". This replaces the card, uses one of the slot's rerolls and strongly lowers interest in that skill (see \[PROGRESSION\]ADAPTIVE\_QUESTING\_SYSTEM).

### **Picking a card**

* The player picks one card and it fills the slot. The other cards are discarded.  
* **Upgrade roll:** right after the pick, the server may offer an upgrade (see Upgrades). The player answers it as part of accepting the quest, and the quest starts once it's answered (decided 12/26/2026). A modified quest doesn't get the roll. An unmodified skill card does (decided 12/25/2026). Upgrades are never shown on the cards.  
* Offers are saved on the server, changes included. Closing the app or backing out and coming back shows the same cards. The player can leave a slot empty as long as they like.  
* After a quest is completed, its activity is skipped in that slot's next Random cards (decided 12/03/2026). The player can still choose it with Modify.  
* Each open slot gets its own cards. An activity already in an active quest isn't dealt again in any version. An activity on another open card isn't dealt again either, except as another version when a skill or attribute has few activities. An activity can be in only one active quest at a time, apart from the related activities an Elite upgrade adds and a quest that returns after a log edit undoes it. If it's also on a card in another slot, that card stays but can't be picked until the active quest ends (decided 12/24/2026). While an upgraded Elite quest asks for a related activity such as stretching, no new stretching card is dealt, but one already on show can still be picked. One session then counts toward both (decided 12/26/2026).  
* **Elite slots** deal Elite quest cards the same way, from Round 7\. They have 3 rerolls a day, the fresh quests question and sealed cards, like Standard slots (decided 12/25/2026). Their cards can be modified too, for a flat 50 XP (decided 12/24/2026).

### **Worked example**

1. The player logs in and opens the quest log. It asks "Want fresh quests for today?" and they tap Yes.  
2. The open slot shows 3 Random cards. One is Networking \- Send a message, target 1, for 18 XP.  
3. They tap Modify, search for tennis and choose Tennis \- Practice. The target fills in as 60 minutes.  
4. The card now reads Tennis \- Practice, 60 minutes, and its XP changes from 18 to 10\.  
5. They pick the card, and the tennis quest fills the slot.

Which activities are dealt, and how often, is decided by the draw in \[PROGRESSION\]ADAPTIVE\_QUESTING\_SYSTEM. That includes the room check, which applies to Random cards: a Standard quest card isn't dealt there for a load pool that's already full for the day (see Diminishing Returns).

## **Upgrades**

From Level 10, the server rolls once right after the player picks a quest, using the odds in \[PROGRESSION\]LEVEL\_UNLOCKS. A modified quest gets no roll: the player can already choose a heavier version, and the chance of an upgrade is one more reason to take a card as dealt (decided 12/24/2026). If the roll gives an upgrade, the player can accept it or keep the quest as it was. Declining an upgrade costs nothing. After a drop or a swap of a stale quest, the dropped quest's rarity is the highest rarity that slot can roll until a quest in that slot is completed: drop an Uncommon quest, and the slot's next quests can only be Common or Uncommon. A roll above the cap steps down to it: a Rare roll in a slot capped at Uncommon is offered as Uncommon, and a slot capped at Common offers nothing (decided 12/25/2026). This stops dropping from being used to fish for upgrades (decided 12/14/2026).

| Rarity | Color | Standard quest | Elite quest | Character XP |
| :---- | :---- | :---- | :---- | :---- |
| Common | Grey | Light version, default target | The base objective | ×1 |
| Uncommon | Green | Moderate version | Base objective plus 1 related activity | ×1.5 |
| Rare | Blue | Heavy version | Base objective plus 2 related activities | ×2 |
| Epic | Purple | Heavy version, double target | Base objective plus 2 related activities, with every objective one version heavier | ×3 |

> * **Related activities** are listed for each Elite activity in the catalog spreadsheet. For example, an overnight camping trip could add a hike, a fishing session or building a campfire.  
> * Each related activity added by an upgrade is one session of its Light version at the default amount, or one version heavier at Epic. "One version heavier" means Light becomes Moderate and Moderate becomes Heavy. Heavy stays Heavy. Epic makes the base objective heavier too: 3 gym sessions of 30 minutes become 3 of 45 minutes (decided 12/25/2026).  
> * **Which related activities:** the server picks at random from the activity's list. Activities the player can already be dealt come first, and activities that wait to be chosen fill in only when there aren't enough. The offer shows what it adds (decided 12/25/2026).  
> * **Cards that are already heavier:** attribute and skill cards can be dealt as Moderate or Heavy. The upgrade is offered anyway and pays its multiplier. It never makes a quest lighter, so Uncommon on a Heavy card keeps it Heavy, and Epic still doubles the target (decided 12/25/2026).  
> * **Exercise limitation:** an upgrade never needs a version that's sealed for the player. It's offered at the highest rarity with nothing sealed in it: a Rare or Epic gym quest is offered as Uncommon, and an Epic Elite quest as Rare when any of its objectives would be sealed (decided 12/25/2026).  
> * **Answered right away:** the player accepts the upgrade or keeps the quest as part of accepting it. The quest starts only then, so an offer never waits on a quest that already has progress (decided 12/26/2026, replacing the rule that an offer waits on the quest). If the player leaves before answering, the same offer is there when they come back, and the slot's other cards can't be picked or rerolled until it's answered. Until then, the quest can't be dropped, go stale or run out. If the exercise answer or the slot's cap changes while the offer is open, the upgrade steps down, or the quest starts as it was picked. It never goes up (as built in R7.4).  
> * An upgraded quest still uses one slot. Category achievements follow the quest's own activity, not the ones an upgrade added (as built in R7.4).  
> * Upgrades never multiply currency (currency is a later phase).  
> * Post-MVP, Rare and Epic upgrades also check readiness (see \[PROGRESSION\]ATTRIBUTES).

## **Running a Quest**

> * **Progress:** logs count toward active quests, whether they're made during the day or in the logout log. One real-world action is logged once (\[PRODUCT\]ACTIVITY\_CATALOG). Which logs count, and how they add up, is in Quest Progress below.  
> * **Standard quests have no timer.** A quest stays in its slot until it's completed, swapped or dropped.  
> * **Dropping:** a quest can be dropped at any time from the quest log. Its progress is lost, and the slot opens again with fresh Random cards. Fishing for cards this way is accepted: if there's a quest the player wants, they should be able to get it. A drop costs 3 interest and caps that slot's upgrade rarity until a quest there is completed (see Upgrades; decided 12/14/2026).  
> * **Stale quests:** a Standard quest that hasn't moved for 3 game days becomes stale, and its panel in the quest log asks "Still on your path?" with Keep and Swap. Rare and Epic quests get 7 game days, because their targets are bigger; until upgrades arrive, every quest is Common and gets 3\. The days count from the quest's last progress, or from the pick if it hasn't moved yet: a quest picked or last moved on Monday asks at Thursday's first login. If yesterday can still be finished, that question comes first, because what's added to yesterday can be progress (decided 12/27/2026), and Keep and Swap wait until it's answered (as built in R9.2). Any progress clears the question and starts the days again. Keep also starts the days again, so a quest that still doesn't move asks again 3 days later. Swap works exactly like a drop: the progress is lost, the slot gets fresh Random cards, it costs 3 interest, and the quest's rarity caps that slot's upgrades. The question never blocks play: logging and picking still work, logs keep counting toward the quest, and leaving it unanswered keeps the quest, with the question still on its panel. Elite quests never go stale, because they end 7 days after the pick (decided 12/14/2026). This replaces the daily new-day choice, retired 12/14/2026.  
> * **Elite quest timer:** 7 days, shown as days left. The day of the pick doesn't count: a quest picked on a Friday, at any time, runs through the next Friday. It ends when that day closes at 3:00 AM, so late-night logs for that Friday still count. Edits to that day's logs close at the same moment, so an edit can never undo an Elite quest after its time is up (decided 12/25/2026). From Round 9, if the player didn't end that last day, the quest waits while the day can still be finished (\[PRODUCT\]LOGOUT\_RITUAL). Activities added to that day can complete it, but today's can't. If they don't, it ends when the day is finished or at midnight (decided 12/27/2026). A quest whose last date was skipped by a time zone change waits too (as built in R9.1). If the time runs out, the quest ends with no interest cost and no rarity cap, and the slot deals new cards straight away, with no message (as built in R7.2). Like any quest, an Elite quest can be dropped at any time. Elite quests never go stale, because they already end 7 days after the pick (decided 12/14/2026).  
> * **Completion:** when every objective reaches its target, the server completes the quest, grants the rewards and deals a new offer for that slot in the same step. An Elite slot waits 3 game days instead: finish on Monday, and new cards come on Thursday. Until then, the slot shows when they arrive. Dropped and expired Elite quests don't start the wait (decided 12/25/2026). The date an Elite quest ends on and the date its slot gets new cards are fixed when they're set, so a date skipped by a time zone change still counts, unlike for stale quests (decided 12/25/2026). If an edit takes away the log that finished an Elite quest but another day's session still completes it, the wait counts from that other day (as built in R7.2).  
> * **Undone by a log edit:** a log that counted toward a completed quest can still be edited (decided 12/14/2026). If, with the edit, the quest no longer reaches its target, it's undone: its XP and \+5 completion interest are taken back, and so are any achievements the edit makes untrue. If its slot only shows an unpicked offer, that offer is cleared and the quest returns, active, with the progress it still has; if a new quest has been picked there, the undone quest is closed. A quest for the same activity in a different slot doesn't stop it from returning, so for a while two active quests can share an activity, and a log counts toward both (decided 12/24/2026). Neither costs interest or adds a rarity cap, and the app warns before saving (decided 12/15/2026, see \[PRODUCT\]ACTIVITY\_CATALOG, Log corrections). An undone Elite quest returns with its time left and its rarity, and the slot's 3-day wait is cancelled (decided 12/25/2026).  
> * **No daily limit on quests.** A player can complete as many quests in a day as they like. Diminishing returns and the room check keep extra quests pointed at areas with room to grow.  
> * **Finishing yesterday's logout** (Round 9): activities logged count toward the quests that were active that day. An added activity's time starts at the end of that day, after every quest picked then, and the player can pick an earlier time. A quest dropped since then gets no credit. An Elite quest completed this way counts as finished yesterday, so its slot's 3-day wait starts from yesterday (decided 12/27/2026). Missed Day Entry never counts toward quests. From Round 12, a log for any of the 3 days before today counts toward every quest that was active when the activity was done (B-100, decided 12/29/2026). An Elite quest that ended yesterday can still be completed by logs for any of those 3 days until midnight, but not by today's logs. If the log that finished it is deleted once its time is up, the quest ends and new cards are dealt (decided 12/29/2026). See \[PRODUCT\]LOGOUT\_RITUAL.  
> * Swapping a skill out of its slot (Round 10): active quests for that skill stay and can be finished. Cards for it that haven't been picked are replaced with fresh Random cards, without using a reroll. The slot's rarity cap stays (decided 12/28/2026).  
> * Quests for a player's own activity (Round 12): from Level 2, the player can create a Standard quest from it, for a flat 10 XP like any quest they make themselves. It's never dealt as a Random card and never becomes an Elite quest, and only its own logs move the quest (\[PRODUCT\]ACTIVITY\_CATALOG, Your Own Activities, decided 12/28/2026).  
> * Daily focus (Round 10): from Level 7, up to 3 active quests can be the day's focus. They show at the top of the quest log. Rules: \[PROGRESSION\]LEVEL\_UNLOCKS (decided 12/28/2026).  
> * Introducing Elite quests (Round 10): the Level 5 level-up screen names them briefly, after Kren's Codex. The next time the player opens the quest log, a short introduction explains them (decided 12/28/2026).

## Quest Progress

Logs add up toward a quest, so a player who comes up short can finish the job later. For example, a player who leaves the gym 15 minutes early can finish a 30-minute gym quest with a 15-minute Light kettlebell workout at home.  
Which logs count toward an objective:

> * **Same activity:** any log of the objective's activity counts. If the activity's versions add up (versions\_differ\_by is AMOUNT in the catalog, set by hand for each activity since 12/15/2026, B-063), any version counts and its full amount is added. If the versions are different actions (KIND), only a log of the same version or a heavier one counts. For example, "Give a presentation" counts toward a "Share an update in a meeting" objective, but not the other way round.  
> * **Other activities for the same skill:** a log of a different activity counts only when it trains the same skill, uses the same time unit (minutes or hours), and has an intensity\_score at least as high as the objective's version. A Light kettlebell workout (intensity 6\) counts toward a Light gym quest (intensity 6), but not toward a Moderate one (intensity 7). A walk doesn't count toward a run quest, and processing the inbox doesn't count toward a deep work quest.  
> * **Counts, reps, pages and cups:** activities measured this way only count toward objectives for the same activity, because amounts of different activities in these units can't be compared.

Rules:

> * **Only logs after the pick count.** Activities done before the quest was picked don't count, even earlier the same day. What matters is when the activity was done, not when it was logged: a walk at 8:00 AM doesn't count toward a walk quest picked at noon, even if it's logged in the evening. Changing a log's time can bring it into a quest or take it out (decided 12/25/2026).  
> * **Extra is dropped.** Amounts beyond the target don't carry over to the next quest.  
> * **Splitting is allowed.** An Epic "120-minute long walk" can be done as four 30-minute walks. It's still two hours of walking.  
> * **One log can count toward several quests.** A log counts toward every active objective it qualifies for, for example a Standard stretching quest and the stretching objective of an upgraded Elite quest. Cards are never dealt for an activity already in an active quest, so this only happens through Elite related activities.  
> * **Elite sessions are days.** In a repeated-sessions Elite quest, a day counts as a session once that day's qualifying logs add up to the base version's default amount, and only one session counts per day. "Complete 3 gym sessions this week" means three separate days. A "1 session" quest and each related activity also need one day's logs to reach the amount. Projects are the exception: their logs add up across days, in any version. Only the project's own activity counts, so resume work doesn't move a portfolio project (decided 12/25/2026). Turn in stays on a session quest after today's session is done, with a note that the next one waits for tomorrow (as built in R7.2).  
> * **No farming.** Splitting work into small logs gains nothing. The limit of 2 rewarded logs per activity per day, the daily cap on character XP from activities, and the one interest bump per activity per day still apply (\[PRODUCT\]ACTIVITY\_CATALOG).

## **Rewards**

> * **Character XP:** rolled when the card is dealt, at random within the type's range (Standard 10 to 25, Elite 50 to 150). Rerolling a card rolls its XP again. A modified Standard quest or a skill card pays a flat 10 XP, and a modified Elite quest or an Elite skill card pays a flat 50 (decided 12/24/2026, Elite skill cards decided 12/25/2026). Elite attribute cards pay a rolled 50 to 150, like Random ones (decided 12/25/2026). The extra on an unmodified Random or attribute card is its bonus, for taking on something the player might not have chosen (decided 12/23/2026).  
> * **Order of multipliers** at completion: base XP × rarity multiplier × diminishing return multiplier, then active buffs (total buff bonus capped at \+25%, see the Effects tab of the catalog spreadsheet). Rounded to the nearest whole number. Debuffs come off after the cap, and a quest finished by the same log that earned a buff isn't boosted by it (decided 12/24/2026, \[PROGRESSION\]BUFFS\_DEBUFFS).  
> * **Activity rewards:** the activity logs that progress a quest give their own normal rewards (character XP, skill XP, attribute points and buffs), the same as any other log. Completing the quest adds the quest reward on top, the same way killing the last monster in a kill quest gives monster XP and quest XP.  
> * **Skill XP from the quest itself:** none. Completing a quest gives character XP only. Skill XP and attribute points come from the activity logs that progress it, so a 30-minute gym session gives the same Strength whether or not it's part of a quest (decided 11/29/2026).  
> * **Achievements and interest scores** update on completion. Interest points for picks, rerolls, swaps, drops and completions are in \[PROGRESSION\]ADAPTIVE\_QUESTING\_SYSTEM.  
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
> * Elite quests always pay in full. Their effort is spread over up to 7 days, so the load on the day they finish doesn't lower their XP. Buffs and debuffs still apply, and the logs themselves are still reduced as usual (decided 12/25/2026).  
> * Quest XP is set when the quest completes. A later correction that changes that day's load doesn't change what the quest paid (decided 12/12/2026). A change to a buff the quest was paid with does, up or down (decided 12/25/2026, \[PROGRESSION\]BUFFS\_DEBUFFS). An edit that leaves the quest short of its target undoes it instead (see Running a Quest). A quest finished by a late-night log uses the load of the day that log counts for, while the new cards it deals use today's load. Quest XP is rounded to a whole number, halves up, and a quest always pays at least 1 XP (decided 12/14/2026).  
> * The same multiplier applies to character and skill XP from activity logs (see \[PRODUCT\]ACTIVITY\_CATALOG). The per-activity limit of 2 rewarded logs a day and the 15 XP daily cap on character XP from activities stay in place.  
> * Attribute points aren't affected. They follow their own daily credit rules in \[PROGRESSION\]ATTRIBUTES.  
> * **Room check:** once a pool's fill reaches 1, Standard quest cards for that pool aren't dealt in Random offers for the rest of the day, so Random points the player toward areas with room left. Attribute cards, skill cards and modified cards skip the room check, because the player chose that area: they're still allowed when the pool is full, and each one says the quest will pay less (decided 12/14/2026, extended 12/23/2026). Elite quest cards ignore the room check, because Elite quests run over 7 days. It runs before the card order (slotted skills, then the same categories, then the whole catalog) and on rerolls too, using the load of the day the cards are dealt on. Cards already dealt stay, even if their pool fills afterward. The Recovery pool never fills (decided 12/12/2026), but it had only 13 Standard quest activities; B-061 brings it to 28 with new Recovery activities, stretching, yoga and foam rolling, and the sleep-support activities (decided 12/15/2026). Since the food trim (B-082, decided 12/25/2026) it has 23, and 16 of those can be dealt before the player has chosen them. When the Physical and Mental pools are both full, an offer can have fewer cards than usual, and a slot with nothing left to deal stays empty until there's something to deal, at the latest at the new day (decided 12/13/2026).  
> * The pools, the fill bands and the multipliers are settings, so they can be tuned without a code change.

**Example:** a Level 3 player has two Standard slots, and their Physical pool has an optimal load of 1\.

> * A 30-minute Light gym session completes a Standard quest. Fill before the log: 0, so the quest pays 100%. The session's load is 1, so the fill is now 1\.  
> * Physical cards stop being dealt for the day. The next offer leans toward Mental and Recovery activities, such as studying or meditation.  
> * If the player already had a tennis quest in another slot and finishes it with an hour of tennis practice (load 2), the fill before the log is 1, so that quest pays 50%. The fill is now 3, and any further physical quest that day pays 10%.

## **Server Rules**

> * The server deals the cards, rolls XP and upgrades, and stores them. The client only sends choices ("fresh quests: yes or no", "change card 1 to this activity, version and target", "reroll card 1", "pick card 2", "drop", "keep" or "swap"). The server checks every change against the catalog, sets the XP itself and refuses to pick a sealed card or a card for an activity already in an active quest.  
> * Each slot has at most one open Random offer and one open offer per attribute or skill. The rerolls used in each slot are counted on the server, per game day.  
> * Completing a quest, granting rewards and dealing the next offer happen in one database transaction. An Elite slot's next offer is dealt when its 3-day wait is over.  
> * A quest goes stale by the server's clock, in game days in the player's time zone (\[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES), counted from its last progress, its pick or its last keep, whichever is latest.  
> * Exploit cases: \[QA\]EXPLOIT\_AND\_ABUSE\_CHECKLIST, section 1 (to be updated for card offers).

## **Data Needed**

To be applied to schema.prisma and the catalog spreadsheet in a follow-up step.

> * **QuestType:** STANDARD and ELITE. MILESTONE stays out until its later phase.  
> * **QuestRarity:** COMMON, UNCOMMON, RARE and EPIC. The grey tier is renamed from Standard to Common, so "Standard" only ever means the quest type.  
> * **New QuestObjective:** quest, activity, target amount, and for repeated-session objectives the number of sessions. A Standard quest has one, an upgraded Elite quest up to three. Quest: remove skillXpReward, since quests give character XP only.  
> * **New QuestOffer and QuestOfferCard:** the user, slot type and index, the cards dealt (activity, rolled XP, flavor text), and the card picked. From 12/14/2026, an offer also records where it came from (Random, an attribute or a skill) and its game date, and a slot records its highest upgrade rarity after a drop. A card keeps its original quest, XP and mentor line beside any change, and a slot records the rerolls used that game day (decided 12/23/2026).  
> * **UserQuest:** slot type and slot index, and the game date an Elite quest ends on (instead of expiresAt, decided 12/25/2026). Remove questDate and the SAVED and DECLINED statuses (rerolls replace declining). Add SWAPPED. From 12/14/2026, it also records the game date of its last progress and of its last keep, so the server can tell when it goes stale. An undone quest either returns to active or is closed as UNDONE (decided 12/15/2026).  
> * **User:** remove lastRerollDate (the Level 11 daily reroll is replaced by card rerolls). The date of the last new-day choice is no longer needed, since the choice was retired 12/14/2026. Add the day's answer about fresh quests and the activities the player has chosen (decided 12/24/2026).  
> * **Catalog spreadsheet, new columns:** quest\_types (STANDARD, ELITE or both), elite\_target ("1 session", "1 project" or a number of sessions, such as "3 sessions"), and related\_activities (activity groups an Elite upgrade can add), plus versions\_differ\_by (AMOUNT or KIND, set by hand for each activity group since 12/15/2026, B-063) and random\_pool (EVERYONE or CHOSEN, added 12/24/2026), which says which activities wait to be chosen.

## **MVP Scope**

> * **MVP:** Standard and Elite quests, separate Standard and Elite slots, card offers (Random, or from an attribute or a skill) that can be modified and rerolled, dropping quests, the 4th card at Level 11, upgrades after the pick, stale quests, the Elite 7-day timer, diminishing returns and the room check.  
> * **Post-MVP:** Milestone quests, quest chains (Level 19), writing your own quests (Level 22), the Mentor's Trial (Level 25), AI-written flavor text and readiness checks on upgrades.

## **Open Decisions**

> * **Skill XP from completing a quest:** decided 11/29/2026. A quest gives character XP only. See Rewards.  
> * **Which logs count toward an objective:** decided 11/30/2026. See Quest Progress.  
> * **Catalog columns:** quest\_types, elite\_target and related\_activities were filled in on 11/29/2026 as a first draft for review. Some related activities don't exist yet (for example, "Build a campfire"). The gaps were closed 12/25/2026: 12 activities stopped being Elite quests, and every Elite activity has a target and at least 2 related activities.  
> * **Tuning:** the fill bands, the multipliers and the 10% floor are first estimates.  
> * **Pacing:** checked 12/25/2026 with Elite quests and upgrades included. The level curve and its times stay as they are until there's real play data (see \[PROGRESSION\]XP\_TABLES).  
> * **Stale quests:** decided 12/14/2026. See Stale quests in Running a Quest.  
> * **Upgrades and modified quests:** decided 12/24/2026. A modified quest gets no upgrade roll, and Elite cards can be modified for a flat 50 XP. Round 7's open points were decided 12/25/2026: an Elite card's target is fixed, an unmodified skill card gets the upgrade roll, and an Elite card from a skill pays a flat 50 XP.

## **Change Log**

> * 11/29/2026: v0.1 created. Standard and Elite quests replace Daily and Weekly quests. Milestone quests moved to a later phase. Separate Standard slots (1 at Level 1, one more every 3 levels) and Elite slots (Level 5 and Level 20). Hearthstone-style card offers: 3 cards, 4 from Level 11, one reroll per card, two from Level 20\. Upgrades are rolled after the pick: heavier versions for Standard quests, related activities for Elite quests. Quests stay until completed or swapped at the new-day choice, and Elite quests expire after 7 days. Diminishing returns and the room check use load pools. The grey rarity is renamed Common.  
> * 11/30/2026: Quest Progress added. Logs add up toward a quest. Any version of the same activity counts when versions differ by amount, and the same or a heavier version when they're different actions. Other activities count when they train the same skill, use the same time unit and are at least as intense. Only logs after the pick count, extra is dropped, and an Elite session is one day. Diminishing returns now leave out the quest's own logs. Quests give character XP only, and skill XP comes from the logs (decided 11/29/2026).  
> * 12/03/2026: v0.2. No Sleep skill activity is ever dealt as a quest. Flavor text comes from the MentorLines tab (placeholders, added 12/01/2026).  
> * 12/03/2026: Rerolls with nothing new are refused and kept. A completed quest's activity is skipped in the slot's next offer. Cards for unslotted skills show the skill name. New-day choice covers quests picked before today and doesn't block play.  
> * 12/04/2026: v0.3. Final flavor lines decided: 10 per mentor, marked FINAL on the MentorLines tab. The Hobbies mentor is Bard Wren. The flavor text open decision is closed.  
> * 12/12/2026: v0.4. Quest XP is set at completion and doesn't change with later corrections. The room check runs before the card order and on rerolls, uses the day the cards are dealt on, and leaves cards already dealt. The Recovery pool holds Vitality's activities while Vitality is on hold.  
> * 12/14/2026: v0.5. With the Physical and Mental pools both full, an offer can have fewer cards than usual, and a slot with nothing left to deal stays empty until there's something to deal (decided 12/13/2026). A quest finished by a late-night log uses that day's load, halves round up, and a quest always pays at least 1 XP (decided 12/14/2026).  
> * 12/14/2026: v0.6. Quest changes for the next round: an empty slot offers Random or Choose an attribute, offers are saved for the day and dealt again at the new day, attribute offers skip the room check, a quest can be dropped at any time for 3 interest, and a drop caps that slot's upgrade rarity until a quest there is completed. The daily new-day keep-or-swap choice is retired, to be replaced by stale quests after 3 days (decided 12/14/2026).  
> * 12/14/2026: v0.7. Stale quests replace the new-day choice (B-060, decided 12/14/2026): a Standard quest with no progress for 3 game days, or 7 for Rare and Epic quests, asks "Still on your path?" with Keep or Swap. Keeping starts the days again, swapping costs the same as a drop (3 interest and the rarity cap), and Elite quests never go stale. Dropping now has its own rule in Running a Quest.  
> * 12/15/2026: v0.8. A log edit can undo a completed quest (B-048): when the edit leaves it short of its target, its XP, completion interest and any achievements the edit makes untrue are taken back, and the quest returns to its slot unless a new quest has been picked there (decided 12/15/2026).  
> * 12/15/2026: v0.9. Sleep and naps stay out of quests, but sleep-support activities can be dealt, and the Recovery pool grows from 13 to 28 Standard quest activities (B-061, decided 12/15/2026).  
> * 12/15/2026: v0.10. A quest card shows the activity's safety note when it has one (B-062, decided 12/15/2026).  
> * 12/15/2026: v0.11. versions\_differ\_by is set by hand for each activity, so whether versions add up or count separately no longer follows the default amounts (B-063, decided 12/15/2026).  
> * 12/15/2026: v0.12. Water is counted in cups instead of liters (B-057, decided 12/15/2026).  
> * 12/24/2026: v0.13. Choosing a Quest rewritten. From Level 2, any card can be modified (activity, version and target) until it's picked, and a modified quest pays a flat 10 XP. The quest log asks once a day whether to deal fresh quests. Quests can be created from an attribute or a skill, with 3 random cards. Each slot has 3 rerolls a day instead of one per card (decided 12/23/2026). Skill cards pay a flat 10 XP, and activities that only suit some players aren't dealt at random until the player has chosen them once (decided 12/24/2026).  
> * 12/24/2026: v0.14. A modified quest gets no upgrade roll, and Elite cards can be modified for a flat 50 XP (decided 12/24/2026).  
> * 12/24/2026: v0.15. Sealed cards: a player whose exercise is limited by an injury or health condition can't accept Heavy physical versions (decided 12/24/2026). Cards from an attribute or a skill are for the first open slot, and a modified quest counts when its card is picked.  
> * 12/24/2026: v0.16. Raising a card's target never changes its version (decided 12/24/2026).  
> * 12/24/2026: v0.17. The daily fresh quests question is asked only when an open slot has cards from an earlier day, and Yes replaces only those. An activity can be in only one active quest at a time, so Tennis can't be dealt or picked while a Tennis quest is active. A raised target stops at the activity's maximum amount per log (decided 12/24/2026).  
> * 12/24/2026: v0.18. A card changed to another category gets a new line from that category's mentor, and Reset card brings back the original line. Cards from an attribute or a skill stay from day to day until they're used or replaced, and Yes to fresh quests replaces older ones with new cards from the same attribute or skill (decided 12/24/2026).  
> * 12/24/2026: v0.19. A quest undone by a log edit returns to its slot even when another quest for the same activity is active. Debuffs come off after the \+25% buff cap, and a buff never boosts a quest finished by the log that earned it (decided 12/24/2026).  
> * 12/25/2026: v0.20. The Recovery pool has 23 Standard quest activities after the food trim (B-082, decided 12/25/2026).  
> * 12/25/2026: v0.21. Round 7 decided. Elite quests: projects add up over the 7 days, the timer ends when the 7th day closes, a finished quest's slot waits 3 game days, they always pay in full, Modify changes only the activity, and skill cards pay a flat 50 XP. Players choose Standard or Elite when they create a quest. Upgrades: unmodified skill cards get the roll, offers wait until they're answered, Epic makes every objective heavier, and offers step down for the rarity cap and the exercise limitation (decided 12/25/2026).  
> * 12/25/2026: v0.22. A log counts toward a quest only if the activity was done after the pick, whenever it's logged. A completed quest is worked out again when a buff it was paid with changes (B-083, decided 12/25/2026).  
> * 12/26/2026: v0.23. Quests say what to do and how much, with no Light, Moderate or Heavy tags. When a card is modified, the target picks the version, as it does for logs (B-084, decided 12/26/2026).  
> * 12/26/2026: v0.24. An upgrade offer is answered as part of accepting the quest, before it starts, instead of waiting on the quest. A related activity of an upgraded Elite quest can still be dealt and picked as its own quest (decided 12/26/2026). Also added: how Elite offers share activities with other cards, fixed Elite dates and projects counting only their own activity (decided 12/25/2026), and details from the R7.2 and R7.3 builds.  
> * 12/27/2026: v0.25. Interest scores and Hide similar quests are on hold (decided 12/27/2026). A related activity isn't dealt again while its Elite quest is active, but a card already on show can be picked (decided 12/26/2026), and details from the R7.4 build.  
> * 12/27/2026: v0.26. An Elite quest whose last day was yesterday waits while yesterday can still be finished, until midnight at the latest. Finishing yesterday's logout is in Round 9, not post-MVP (decided 12/27/2026).  
> * 12/28/2026: v0.27. What a skill swap does to quests and cards, and the daily focus (Round 10, decided 12/28/2026), plus details from the R7.3b and R9 builds.  
> * 12/28/2026: v0.28. Elite quests are introduced in the quest log after Level 5 (decided 12/28/2026).  
> * 12/28/2026: v0.29. Quests for a player's own activity, from Round 12 (B-088, decided 12/28/2026).  
> * 12/29/2026: v0.30. From Round 12, logs for the 3 days before today count toward quests that were active then (B-100, decided 12/29/2026).  
> * 12/29/2026: v0.31. Until midnight, logs for any of the 3 listed days can complete an Elite quest that ended yesterday (B-100, decided 12/29/2026).