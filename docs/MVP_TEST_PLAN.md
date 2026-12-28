<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1pOZhsu3VO1YntJZMh5Joqiq2o7cOgEfz9m7g4y4_oUM/edit | Exported 2026-12-28 -->

# **MVP Test Plan**

**Version: 0.25**  
**Status:** Draft  
**Last Updated: 12/28/2026**  
**Owner:** Travis  
**Source:** \[PRODUCT\]MVP\_FUNCTIONAL\_REQUIREMENTS v0.1

## **Purpose**

This document turns every MVP requirement into a test you can run. If a requirement has no test, it is not done. If a test fails, the vertical slice is not done.  
In the Four Levels model from 00\_READ\_ME\_FIRST, requirements say what MUST happen. This plan proves that it DOES happen.

## **How to Use This Plan**

> * Each test has an ID in the form **TC-AREA-\#\#\#** and lists the REQ IDs it covers.  
> * Tests are grouped by phase, matching the MVP Development Roadmap. Run a phase's tests at that phase's verification gate.  
> * Re-run all earlier phases' tests before closing a new phase (regression check). Later slices often break earlier ones.  
> * Update the **Status** column each time you run a test: Not Run, Pass, Fail, or Blocked.  
> * When asking Claude Code to build a slice, paste in that phase's tests and ask it to write automated tests for them.  
> * Abuse and cheating scenarios live in the separate \[QA\]EXPLOIT\_AND\_ABUSE\_CHECKLIST.

## **Phase 2: Accounts and Character Sheet**

| Test ID | Covers | Steps | Expected Result | Status |
| :---- | :---- | :---- | :---- | :---- |
| TC-ACCOUNT-001 | REQ-ACCOUNT-001 | Sign in with a Google account for the first time. | Account is created and character creation starts. Afterward the user lands on the Character Sheet at Level 1 with 0 XP. | Not Run |
| TC-ACCOUNT-002 | REQ-ACCOUNT-001 | Sign out, then sign in again with the same Google account. | The existing character loads. No duplicate account is created. | Not Run |
| TC-ACCOUNT-003 | REQ-ACCOUNT-002 | Log out, then sign in with Google again. | User is returned to their Character Sheet. | Not Run |
| TC-ACCOUNT-004 | REQ-ACCOUNT-002 | Cancel the Google sign-in, or deny permission. | User returns to the sign-in page with a short message. No account is created. | Not Run |
| TC-ACCOUNT-005 | REQ-ACCOUNT-003, REQ-ACCOUNT-004, REQ-DATA-002 | Earn XP, log out, close the browser, log back in. | Level, XP, skills and streak match the values before logout. | Not Run |
| TC-CHAR-001 | REQ-CHAR-001 | Open the Character Sheet as a new user. | A character profile exists with name and avatar. (Name only until avatars arrive in R11.3.) | Not Run |
| TC-CHAR-002 | REQ-CHAR-002 | View the Character Sheet after earning XP, a buff, and an achievement. | Shows current level, total XP, active buffs, active debuffs and recent achievements. | Not Run |
| TC-CHAR-003 | REQ-CHAR-003 | Earn XP partway into a level. | Progress bar shows current XP vs. XP required for next level, matching the XP Table. | Not Run |
| TC-AVATAR-001 | REQ-CHAR-004 | Create a character. Then open the app with a character made before avatars. | Creation needs an avatar before it continues, and the character sheet shows it. The existing character is asked once, at its next visit, after any moments and morning questions. | Not Run |
| TC-AVATAR-002 | REQ-CHAR-004 | Reach Levels 10, 20 and 30\. At Level 20, switch avatars in Settings twice, then correct a log so the character owes XP. | The look changes at Levels 10, 20 and 30, along with the title. A switched avatar shows the look for the character's level. A correction that leaves XP owed doesn't change it. Quests, XP and the title are the same with every avatar. | Not Run |
| TC-LOOK-001 | REQ-LOOK-001 | With the device set to light mode, then to dark, open every screen on a phone and in a window 320 pixels wide. | Every screen has the same dark look in both settings. All text has a contrast of at least 4.5 to 1, and nothing is cut off. | Not Run |
| TC-LOOK-002 | REQ-LOOK-005 | Compare every screen with the approved list. Log guitar three times in a day and tap the line on the third log. Visit the same screens a second time. Delete a log that finished a quest. Repeat with a screen reader. | Every line matches the approved list. The third guitar log says in a few words that it only counts toward quests, and a tap says why. The second visit shows the short version of anything explained on the first. The warning before the delete and the health lines show in full. A screen reader can open and read each reason. | Not Run |

## **Phase 3: Quest Log, XP Engine and Interest Scoring**

| Test ID | Covers | Steps | Expected Result | Status |
| :---- | :---- | :---- | :---- | :---- |
| TC-QUEST-001 | REQ-QUEST-001 | Open the Quest Log as a new user. | One Standard quest slot shows an offer of 3 quest cards. | Not Run |
| TC-QUEST-002 | REQ-QUEST-002 | As a Level 5 player, open the Quest Log. | Standard and Elite quests show in their own slots: 2 Standard quest slots and 1 Elite quest slot. | Not Run |
| TC-QUEST-003 | REQ-QUEST-003 | Pick one card from a quest offer. | The picked quest fills the slot and the other cards are discarded. Status saved as ACCEPTED. | Not Run |
| TC-QUEST-004 | REQ-QUEST-004 | Use an open slot's 3 rerolls on any of its cards, then try a fourth. Then reroll a card in another open slot. | Each reroll replaces the card with a different quest. The fourth is refused until the next game day, and the other slot still has its own 3\. | Not Run |
| TC-QUEST-005 | REQ-QUEST-005 | Complete an accepted quest. | Status changes to COMPLETED, the quest moves to the Completed section, and a new offer is dealt for that slot. | Not Run |
| TC-QUEST-006 | REQ-QUEST-006, REQ-QUEST-007 | Complete a quest that lists its rewards. | Exactly the listed rewards are granted, no more and no less. | Not Run |
| TC-QUEST-007 | REQ-QUEST-008, REQ-QUEST-009 | View the Quest Log with a mix of active and completed quests. | Active quests, completed quests and reward info are all visible. | Not Run |
| TC-QUEST-008 | REQ-QUEST-010, REQ-QUEST-011 | Pick a Standard quest and log nothing toward it for 3 game days, then log in. | The quest is still in its slot, and its panel asks "Still on your path?" with Keep and Swap, without blocking play. Keep starts the 3 days again. Swap clears the quest and the slot gets fresh Random cards. | Not Run |
| TC-QUEST-009 | REQ-QUEST-010 | As a Level 5 player, pick an Elite quest on a Friday evening and leave it unfinished. | The quest runs through the next Friday. When that day closes at 3:00 AM, it ends with no interest cost and no rarity cap, and the Elite slot deals new cards. | Not Run |
| TC-QUEST-010 | REQ-QUEST-013 | Open a quest offer, reroll one card, then close the app and open it again. | The same cards show, and the slot has 2 rerolls left. | Not Run |
| TC-QUEST-011 | REQ-QUEST-004 | As a Level 11 player, open a quest offer. | Level 11 deals 4 cards, in Standard and Elite offers. An offer that was already open keeps its 3 cards until new ones are dealt. | Not Run |
| TC-QUEST-012 | REQ-QUEST-014 | As a Level 3 player, complete a 30-minute Light gym quest, then complete a physical quest in the second slot with an hour of tennis. | The gym quest pays 100% of its XP. The tennis quest pays 50%, because the Physical pool was already full before its log. | Not Run |
| TC-QUEST-013 | REQ-QUEST-015 | As a Level 3 player, complete a 30-minute Light gym quest, then look at the next offer. | No Physical quest cards are dealt for the rest of that day. | Not Run |
| TC-QUEST-014 | REQ-QUEST-016 | Pick a 30-minute gym quest. Log a 15-minute gym session, then a 15-minute Light kettlebell workout. | Both logs count (same skill, same time unit, kettlebell is at least as intense) and the quest completes. | Not Run |
| TC-QUEST-015 | REQ-QUEST-016 | Pick a 15-minute easy jog quest and log a 30-minute walk. | The walk doesn't count, because it's less intense than the jog. | Not Run |
| TC-QUEST-016 | REQ-QUEST-016 | With a "Share an update in a meeting" quest, log "Give a presentation". With a "Give a presentation" quest, log "Share an update in a meeting". | The heavier log counts toward the lighter objective. The lighter log doesn't count toward the heavier one. | Not Run |
| TC-QUEST-017 | REQ-QUEST-016 | Log a 15-minute walk, then pick a 15-minute walk quest. | The earlier walk doesn't count. Only activities done after the pick count. | Not Run |
| TC-QUEST-018 | REQ-QUEST-016 | With a "3 gym sessions" Elite quest, log two 30-minute gym sessions on the same day. | Only one session counts for that day (1 of 3). | Not Run |
| TC-QUEST-019 | REQ-QUEST-014, REQ-QUEST-016 | With no other physical activity that day, finish a 45-minute gym quest as 30 minutes plus 15 minutes. | The quest pays 100% of its XP, the same as one 45-minute log. Its own logs don't lower the multiplier. | Not Run |
| TC-QUEST-020 | REQ-QUEST-003 | At Level 2, change a Networking card worth 18 XP to Tennis \- Practice, then tap Reset card. | The target fills in as 60 minutes and the XP shows 10\. The mentor changes from Quartermaster Thorne to Bard Wren, with one of Bard Wren's lines. Reset card brings back Networking, 18 XP and its original line. | Not Run |
| TC-QUEST-021 | REQ-QUEST-001 | Open the quest log on a new game day with yesterday's cards in an open slot. Answer No, and on the next game day answer Yes. On a third game day, start with no slot open, complete a quest, then open the quest log. | No keeps yesterday's cards and Yes replaces them. Active quests stay either way. It doesn't ask again that day. On the third day it doesn't ask, because every open card was dealt that day. | Not Run |
| TC-QUEST-022 | REQ-QUEST-017 | At Level 2, create a quest from the Tennis skill. | The 3 cards are Hit against a wall, Practice and Match, and each pays 10 XP. | Not Run |
| TC-QUEST-023 | REQ-QUEST-018 | With a new character, deal Random cards many times. Then change a card into Physical therapy, pick it, and deal again. | Physical therapy never shows before it's chosen. From then on it can be dealt. | Not Run |
| TC-QUEST-024 | REQ-QUEST-003, REQ-QUEST-017 | With a Tennis quest active and another slot open, create a quest from the Tennis skill. Then send a pick request for a Tennis card still open in another slot. | The app says there's already a Tennis quest and deals no cards. The pick is refused until the active quest ends. | Not Run |
| TC-QUEST-025 | REQ-QUEST-003 | At Level 2, change a card to Push-ups and set the target to 300, then to 301\. | 300 is allowed. 301 is refused, because the maximum per log is 300\. | Not Run |
| TC-QUEST-026 | REQ-QUEST-001, REQ-QUEST-017 | At Level 2, create cards from Strength, change one of them and pick none. On the next game day, answer No to fresh quests and tap Strength again. On the day after, answer Yes. | After No, the same Strength cards show, with the change kept. After Yes, new Strength cards replace them. | Not Run |
| TC-QUEST-027 | REQ-LOG-002, REQ-QUEST-003 | Complete a walk quest, pick another walk quest in a different slot, then shorten the first walk so its quest falls short. The first slot only shows cards. | The first quest returns to its slot, active, beside the second one. A new walk counts toward both. | Not Run |
| TC-QUEST-028 | REQ-QUEST-010, REQ-LOG-002 | Pick an Elite quest on a Friday evening. Eight days later, at 1:00 AM on Saturday, finish it with a log and answer yes to the late-night question. Before 3:00 AM, shorten that log so the quest falls short. | The late-night log counts and completes the quest. The edit undoes it: the quest returns to its slot, active, and the slot's wait is cancelled. At 3:00 AM the quest ends, and that log can no longer be edited. | Not Run |
| TC-QUEST-029 | REQ-QUEST-012 | Complete an Elite quest on a Monday and open the quest log each day until Thursday. Then pick another Elite quest and drop it. | The slot shows when its new cards arrive, and deals them on Thursday. After the drop, it deals new cards straight away. | Not Run |
| TC-QUEST-030 | REQ-QUEST-016 | Pick the Elite quest Painting \- Finish a painting (120 minutes) and log 40 minutes of Painting \- Session on three days. Then pick Hike \- Long or steep hike (240 minutes) and log 120 minutes on two days. | The painting quest completes on the third day, because a project adds up in any version. The hike quest doesn't complete, because its session has to be done in one day. | Not Run |
| TC-QUEST-031 | REQ-QUEST-003 | Modify an Elite card worth 120 XP into the gym. Then try to change its version and its number of sessions. | The card shows 3 gym sessions of 30 minutes, with 120 XP crossed out and then 50 XP. The version and target can't be changed, and the server refuses a request that tries. | Not Run |
| TC-QUEST-032 | REQ-QUEST-017 | With a Standard and an Elite slot open and no Guitar card on show, tap Guitar and choose Elite. Pick the card, then tap Camping. | The Guitar offer is one Elite card, 5 sessions of 10 minutes for 50 XP. Camping doesn't offer to create a quest, because it has only Elite quests and no Elite slot is open. | Not Run |
| TC-QUEST-033 | REQ-QUEST-014 | With the Physical pool already full for the day and no buffs active, log the last session of a "3 gym sessions" Elite quest worth 100 XP. | The quest pays 100 XP, because Elite quests always pay in full. The gym log itself is still reduced. | Not Run |
| TC-QUEST-034 | REQ-QUEST-003 | Change a card to a run and raise its target from 15 to 60 minutes. Try 10 minutes. Repeat as a player whose exercise is limited, then lower the target to 30\. | The card says "Run for 60 minutes" for 10 XP and is the Heavy version behind the scenes. A target below 15 is refused. With the exercise limitation, the card is sealed at 60 minutes and opens again at 30\. | Not Run |
| TC-LOG-001 | REQ-LOG-001 | Log 30 minutes toward a quest with a 45-minute target, then change the log to 20 minutes. | Quest progress shows 20 of 45, and character and skill XP match a 20-minute log. | Not Run |
| TC-LOG-002 | REQ-LOG-002 | Complete a 30-minute quest with one 40-minute log. Change the log to 35 minutes, then to 20 minutes. | At 35 minutes the quest stays complete. At 20 the app warns first; after saving, the quest's XP and any achievement it made untrue are taken back, and the quest returns to its slot at 20 of 30 if no new quest was picked there. | Not Run |
| TC-LOG-003 | REQ-LOG-001 | After 3:00 AM, try to edit a log from the previous game day. Then, between 12:00 and 3:00 AM, edit a log from the day that just ended. | The first edit is refused: only logs from the current game day can be corrected. The second is allowed, because the day that just ended stays open until 3:00 AM. | Not Run |
| TC-LOG-004 | REQ-LOG-001, REQ-QUEST-016 | Pick a 15-minute walk quest at noon. In the evening, log a 15-minute walk done at 8:00 AM. Change its time to 1:00 PM, then back to 8:00 AM. | At 8:00 AM the walk doesn't count. At 1:00 PM it counts and completes the quest. Moving it back warns first, then undoes the quest and takes back its XP. | Not Run |
| TC-LOG-005 | REQ-LOG-001, REQ-TIME-001 | At 3:00 PM, open the log form, then send logs with the times 5:00 PM today and 3:00 PM yesterday. At 1:00 AM that night, log one activity with the time 11:00 PM and another left at Now. | The form starts at Now. The server refuses 5:00 PM and yesterday's time. At 1:00 AM, the 11:00 PM log counts for the day that just ended without a question, and the log left at Now asks the late-night question. | Not Run |
| TC-LOG-006 | REQ-LOG-001 | Search for "PT" and open Physical therapy. Then search for "driving range" and open Golf. | Physical therapy shows once and the form asks only for the time. Golf shows once and the form asks which one was done, with Driving range already chosen. Nothing shows a Light, Moderate or Heavy tag. | Not Run |
| TC-LOG-007 | REQ-LOG-001 | Pick a 15-minute run quest and tap Turn in. Log 5 minutes, then tap Turn in again and log 10\. Then open a new run log from search, and a first log of another activity. | Turn in starts at 15 the first time and at 10 the second. The new run log starts at 10, the last amount logged. A first log of an activity starts at its smallest usual amount. | Not Run |
| TC-LOG-008 | REQ-LOG-004 | Log guitar and a run, then log guitar twice more. | The first two cards show the attribute points and any mastery-up they gave, and no XP. The total next to Today's logs is the sum of the day's log XP. The third guitar log adds nothing to it, and the line about it paying less is by the total. | Not Run |
| TC-ICON-001 | REQ-LOOK-002 | Find Run, Boxing, Chess and Water in the activity picker, then log each one. | Run and Boxing have their own icons, and Chess has the one for Games. Each is in the color of the attribute it trains, and Water is grey. Every active activity in the catalog has an icon. | Not Run |
| TC-OWN-001 | REQ-LOG-005 | Search for something that isn't in the catalog. Say it's like Run but harder. Log 45 minutes of it, then log two runs. | The app first asks "Is it one of these?", then offers a category list. The copy's versions start at 10, 25 and 45 minutes, so 45 minutes is Heavy. The second run gives no XP, because it's the third log against their shared limit of 2\. | Not Run |
| TC-OWN-002 | REQ-LOG-005 | Say a new activity is like nothing in the catalog and pick a skill. Create a second one for the same skill. Log the first twice and the second once. | Light, Moderate and Heavy are 15, 30 and 60 minutes, with 5, 10 and 20 mastery XP before any reductions. Only the first 2 logs of the day are rewarded, because both activities share the limit for that skill. Neither gives a buff. | Not Run |
| TC-OWN-003 | REQ-LOG-005 | Create a copy of Run at Level 1, then reach Level 2\. Create a quest from the copy, pick a run quest too, and log each activity. | At Level 1 there's no quest for it. At Level 2 the quest pays a flat 10 XP. Logging the copy moves only its own quest, and logging a run moves only the run quest. It never shows up as a Random card or an Elite quest. | Not Run |
| TC-OWN-004 | REQ-LOG-005 | Create 10 activities and try an 11th. Rename one, change another to harder, and delete a third that has logs. Try to create one called Tennis. | The new name shows everywhere, and the old logs keep their XP. Only later logs use the new difficulty. Deleting hides it from search and quick picks, keeps its logs, and lets an 11th activity be created. An 11th before that is refused, and so is a name that's already used. | Not Run |
| TC-FINISH-001 | REQ-LOG-003 | On Monday, log an activity but don't tap End the day. Open the app on Tuesday after 3:00 AM. Repeat with a Monday that was ended. | The first thing shown says Monday closed before the player ended it, and asks if there's anything to add. Streaks, news of a broken streak or a used Grace, the sleep check-in and the stale quest question come after it. When Monday was ended, it isn't asked. | Not Run |
| TC-FINISH-002 | REQ-LOG-003 | On Tuesday, tap Skip. Look at the character sheet and Missed Day Entry at 11:00 PM, then again after midnight. | Until midnight, the Finish yesterday link works and Missed Day Entry doesn't list Monday. After midnight the link is gone and Missed Day Entry lists Monday. | Not Run |
| TC-FINISH-003 | REQ-LOG-003, REQ-STREAK-004 | Pick a quest on Sunday and don't open the app on Monday. On Tuesday, finish Monday with an activity that matches the quest. | The activity counts toward the quest and marks Monday for the streak. A streak that Monday broke is restored, or a Grace it used is given back. The XP counts within Monday's daily limits. | Not Run |
| TC-FINISH-004 | REQ-LOG-003, REQ-QUEST-016 | Pick a quest at 9:00 PM on Monday. On Tuesday, add a matching activity to Monday and leave its time alone. Repeat with the time set to 8:00 AM. | The time starts at the end of Monday, so the activity counts toward the quest. At 8:00 AM it doesn't, because it was done before the pick. | Not Run |
| TC-FINISH-005 | REQ-LOG-003, REQ-QUEST-010 | Have an Elite quest one session short on Monday, its last day, and don't end Monday. On Tuesday, log the activity for today, then add the missing session to Monday. Repeat adding nothing, repeat with Skip, and repeat with a Monday that was ended. | Tuesday's log doesn't count toward it. Monday's session completes it, and its slot gets new cards on Thursday. Adding nothing ends it, Skip leaves it until midnight, and with Monday ended it's over at 3:00 AM. | Not Run |
| TC-FINISH-006 | REQ-LOG-003 | Add two activities to yesterday and save. Try to change one, then try to finish yesterday again. On another day, finish yesterday without adding anything. | A review lists both activities before they're saved. Changing one and finishing again are both refused. Adding nothing still finishes the day. | Not Run |
| TC-XP-001 | REQ-XP-001 | Complete a quest and check XP before and after. | Character XP increases by the quest's reward value. | Not Run |
| TC-XP-002 | REQ-XP-002 | Complete a quest and watch the screen. | An XP gain message or animation appears immediately, without a page refresh. | Not Run |
| TC-XP-003 | REQ-XP-003 | Complete one quest of each type. | Each reward falls within the range defined in the XP Table for that quest type. | Not Run |
| TC-XP-004 | REQ-XP-005 | Click Complete twice quickly on the same quest. | XP is awarded once. XpLog shows a single entry. | Not Run |
| TC-XP-005 | REQ-XP-001, REQ-CHAR-003 | Set character XP to 45 of 50 at Level 1, then complete a 25 XP quest. | Character reaches Level 2\. Overflow XP (20) carries over. Level-up animation plays. | Not Run |
| TC-XP-006 | REQ-XP-001 | Complete a large quest worth enough XP to cross two levels. | Character gains both levels. No XP is lost. | Not Run |
| TC-INT-001 | REQ-INT-001, REQ-INT-002 | On hold. Pick a Fitness quest card. | Fitness interest score increases by the defined amount (currently \+3, applied to the activity, skill, specialization and category). | Not Run |
| TC-INT-002 | REQ-INT-003 | On hold. Reroll a Fitness quest card. | Fitness interest score decreases by the defined amount (currently \-3, applied to the activity, skill, specialization and category). | Not Run |
| TC-INT-003 | REQ-INT-004, REQ-INT-006 | On hold. Complete a quest, log out, log back in. | Interest score updated automatically (currently \+5) and still correct after login. | Not Run |
| TC-REC-001 | REQ-INT-005, REQ-REC-001, REQ-REC-002 | On hold. Over a few days, pick and complete several Fitness quests and reroll several Career cards, then open new offers. | Fitness quests appear more often than Career quests. | Not Run |
| TC-REC-002 | REQ-REC-003 | On hold. With strong Fitness interest, open several new offers. | At least one exploratory quest from another category appears. | Not Run |
| TC-REC-003 | REQ-REC-004 | On hold. Code review of the recommendation function. | Weights are configurable parameters, not hardcoded values. | Not Run |
| TC-UPG-001 | REQ-QUEST-002 | As a Level 9 player, pick 20 quests. | No upgrade offers appear below Level 10\. | Not Run |
| TC-UPG-002 | REQ-QUEST-002 | As a Level 10 player, pick 50 quests. | Each pick rolls once, right after the pick, and upgrades are never shown on the cards. About 30% of picks offer an Uncommon upgrade and none offer Rare or Epic. | Not Run |
| TC-UPG-003 | REQ-QUEST-002, REQ-XP-001 | Accept an Uncommon upgrade of a 15-minute walk quest and complete it. | The quest becomes "Walk for 30 minutes" (the Moderate version, not shown), and character XP is the base reward times 1.5. | Not Run |
| TC-UPG-004 | REQ-QUEST-002, REQ-INT-003 | Decline an upgrade offer and keep the normal quest. | The normal quest stays available with its normal reward. Interest scores are on hold, so there's nothing to check there. | Not Run |
| TC-UPG-005 | REQ-QUEST-002 | As a Level 20 player whose exercise is limited by an injury or health condition, have a gym quest roll Rare, then an Elite Tennis quest roll Epic. | The gym quest is offered as Uncommon, in its Moderate version. The Tennis quest is offered as Rare: 2 related activities are added, and nothing in it is Heavy. | Not Run |
| TC-UPG-006 | REQ-QUEST-002 | At Level 20, accept an Uncommon upgrade, then drop the quest. Have the slot's next pick roll Rare. Complete that quest, and have the pick after it roll Rare too. | The first Rare roll is offered as Uncommon. After a quest in that slot is completed, the next Rare roll is offered as Rare. | Not Run |
| TC-UPG-007 | REQ-QUEST-002 | Pick a walk quest that gets an upgrade offer and close the app without answering. Log a walk, then open the quest log again and accept the offer. | The same offer is still there, and the slot's other cards can't be picked or rerolled. The quest hadn't started, so the walk doesn't count toward it. The quest starts at 0 once the offer is answered. | Not Run |
| TC-UPG-008 | REQ-QUEST-002 | At Level 20, accept an Epic upgrade of a "3 gym sessions" Elite quest worth 100 XP, and complete it. | The quest asks for 3 gym sessions of 45 minutes and one session each of 2 related activities in their Moderate version. With no buffs active, it pays 300 XP. | Not Run |
| TC-UPG-009 | REQ-QUEST-002 | At Level 10, with room in the Physical pool, take the Tennis \- Match card from a skill offer unchanged. Have the roll give Uncommon, accept it and complete the quest. | The upgrade is offered. The quest stays Tennis \- Match with the same target, never a lighter version, and pays 15 XP instead of 10\. | Not Run |
| TC-UPG-010 | REQ-QUEST-002, REQ-QUEST-003 | With a stretching card on show in a Standard slot, accept an upgrade that adds stretching to an Elite quest. Pick the stretching card, then log enough stretching for both. | The stretching card can still be picked, and one stretching session counts toward both quests. No new stretching card is dealt while the Elite quest is active. | Not Run |

## **Phase 4: Skills and Achievements**

| Test ID | Covers | Steps | Expected Result | Status |
| :---- | :---- | :---- | :---- | :---- |
| TC-SKILL-001 | REQ-SKILL-001, REQ-XP-004 | Complete a quest tagged to the Strength skill. | Strength XP and character XP both increase. No other skill changes. | Not Run |
| TC-SKILL-002 | REQ-SKILL-002 | Open the Skills Grid. | Skills are grouped under multiple categories. | Not Run |
| TC-SKILL-003 | REQ-SKILL-003, REQ-SKILL-005, REQ-SKILL-006 | View any skill on the Skills Grid. | Shows its own level and XP needed for next level. | Not Run |
| TC-SKILL-004 | REQ-SKILL-004 | Complete three quests for the same skill. | Skill XP equals the sum of all three rewards. | Not Run |
| TC-SKILL-005 | REQ-SKILL-007 | Push a skill past its level threshold. | Skill level increases automatically. Overflow XP carries over. | Not Run |
| TC-SKILL-006 | REQ-SKILL-003 | Set a skill to Level 50 and complete another quest for it. | Skill stays at 50 (the cap). Character XP is still awarded. | Not Run |
| TC-SKILL-007 | REQ-SKILL-008 | Log the first Light activity for a skill in a slot. | The skill reaches Level 1 with a "New skill" moment and shows 5 of 15 XP toward Level 2\. | Not Run |
| TC-SKILL-008 | REQ-SKILL-008 | Bring a skill to 15 total skill XP, then to 32\. | Level 2 at 15 total and Level 3 at 32 total, matching \[PROGRESSION\]XP\_TABLES. | Not Run |
| TC-SKILL-009 | REQ-SKILL-008, REQ-UNLOCK-006 | Log an activity three times for a skill that isn't in a slot, then put the skill in a slot. | No mastery shows before. After, all three logs' mastery arrives in one moment. | Not Run |
| TC-ACH-001 | REQ-ACH-001, REQ-ACH-002 | Review achievement list in the database or UI. | Each achievement has written unlock criteria. | Not Run |
| TC-ACH-002 | REQ-ACH-003, REQ-ACH-004 | Complete your first quest as a new user. | "First Steps" (or equivalent) unlocks automatically and an unlock banner shows. Quest XP plus achievement XP (at least 60\) takes the player to Level 2 in the same moment, and the level-up animation plays. This must work even for the lowest-XP Standard quest. | Not Run |
| TC-ACH-003 | REQ-ACH-005 | Unlock an achievement, then view the achievement list. | Achievement is recorded as unlocked with a date. | Not Run |
| TC-ACH-004 | REQ-ACH-006 | Complete 5 of 10 quests toward a "complete 10 quests" achievement, log out and back in. | Progress still shows 5/10. | Not Run |
| TC-ACH-005 | REQ-ACH-003, REQ-DATA-003 | Trigger the same achievement condition a second time. | Achievement does not unlock again and its XP bonus is not awarded twice. | Not Run |
| TC-UNLOCK-001 | REQ-UNLOCK-007 | Fill an empty skill slot, then swap its skill right away. Try to swap the same slot again, then a different slot. | The first swap works. The same slot refuses another until 14 days later, and says when. The other slot can be swapped. The old skill keeps its mastery XP, out of sight. | Not Run |
| TC-UNLOCK-002 | REQ-UNLOCK-007 | With an active Guitar quest and an open offer created from Guitar, swap Guitar for Piano. Log Guitar twice, and swap it back after 14 days. | The Guitar quest stays and can be finished. The offer gets Random cards, and no reroll is used. Both logs' mastery arrives when Guitar is back in a slot. | Not Run |
| TC-UNLOCK-003 | REQ-UNLOCK-007 | Log Photography three times and Chess once, with neither in a slot. Open an empty slot. | Photography is suggested first, then Chess, and never more than 3 skills. A skill last logged over 90 days ago isn't suggested. | Not Run |
| TC-UNLOCK-004 | REQ-UNLOCK-012 | At Level 13, swap a skill, then try the same slot again 8 days later. Reach Level 14 and try again. | At Level 13 the swap is refused until 14 days have passed. At Level 14 the same slot can be swapped straight away, and again 7 days later. | Not Run |
| TC-TITLE-001 | REQ-UNLOCK-008 | Reach Level 10 having logged mostly guitar, with a Great sleep check-in every morning. | The title is Musician, not Rest Keeper. It gets a moment and shows on the character sheet. | Not Run |
| TC-TITLE-002 | REQ-UNLOCK-008 | After Level 10, log mostly runs until Cardio has the most mastery XP of the last 90 days. Then log nothing for 90 days. Then reach Level 20\. | At the next day's first visit the title becomes Pathfinder, with a moment. With nothing logged it stays. At Level 20 it becomes Long-Strider. | Not Run |
| TC-RECAP-001 | REQ-UNLOCK-008 | Reach Level 10, close the recap, then open the Achievements tab. Repeat with a character already past Level 10 when the recap goes live. | The recap opens once and can be opened again from the tab, with the same numbers. The other character gets its title and recap at the next visit. | Not Run |
| TC-RECAP-002 | REQ-UNLOCK-013 | Reach Level 17 mid-month, then open the app on the 1st of the next month. Close the report and open the Achievements tab. Repeat at Level 16\. | The report on the month before opens once, with progress by category and skill, and can be opened again from the tab with the same numbers. At Level 16 there's no report. | Not Run |
| TC-FOCUS-001 | REQ-UNLOCK-009 | At Level 7 with 4 active quests, one of them Elite, choose 3 as the focus and try a fourth. Finish one, move one forward, then tap End the day. | The fourth is refused. The 3 show at the top of the quest log. The recap shows one finished, one moved forward and one not started. No extra XP is paid. | Not Run |
| TC-FOCUS-002 | REQ-UNLOCK-009 | Skip the focus question, then set a focus from the quest log. Look again after midnight. Repeat with no active quests, and at Level 6\. | Skipping costs nothing and the focus can still be set that day. After midnight it's empty. With no active quests, or at Level 6, the question isn't asked. | Not Run |
| TC-FADE-001 | REQ-UNLOCK-010 | At Level 13, don't log Guitar for 21 full days. | A warning shows on Guitar 3 days before the first loss. It loses 2% after 14 days and again after 21\. The character level, achievements and unlocks don't change. | Not Run |
| TC-FADE-002 | REQ-UNLOCK-010 | Leave a skill for 6 months, then log it until it's past its old best. | It never drops below 75% of its best mastery XP. Logs earn double until it's back at its best, then the usual amount. Character XP is never doubled, and no achievement is paid twice. | Not Run |
| TC-FADE-003 | REQ-UNLOCK-010 | Reach Level 13 with a slotted skill not logged for 30 days. With another skill, let it lose 2%, then log it for an earlier day through Missed Day Entry. | Nothing fades on reaching Level 13, because the days start then. The other skill's fading is worked out again from the day it was practiced. | Not Run |
| TC-CODEX-001 | REQ-UNLOCK-011 | Look for the Codex at Level 4, reach Level 5, then open the quest log. Reach Level 6\. Repeat with a character already at Level 9 when the Codex goes live. | There's no Codex at Level 4\. The Level 5 screen shows the Codex and its first entry, then names Elite quests briefly. Opening the quest log introduces Elite quests once. Level 6 opens a second entry and names it. The Level 9 character has 5 entries open. | Not Run |
| TC-REWARD-001 | REQ-LOOK-003 | Pick a 30-minute guitar quest. Log 20 minutes, then 10 more. | The first log only fills the bar on its card. The second opens the full screen with character XP, mastery and the attribute, in that order. Each bar goes from its old value to its new one, and the amounts match the log and the quest. | Not Run |
| TC-REWARD-002 | REQ-LOOK-003, REQ-UNLOCK-008 | Finish a quest that takes the character to Level 10\. Repeat on a device set to reduce motion. | The quest screen comes first, then Level 10 with its tier, the first title, the new unlocks and the avatar's new look. Its button opens the recap. With reduced motion, every bar shows its final value with nothing moving. | Not Run |

## **Phase 5: Streaks, Check-Ins and Buffs**

| Test ID | Covers | Steps | Expected Result | Status |
| :---- | :---- | :---- | :---- | :---- |
| TC-STREAK-001 | REQ-STREAK-001, REQ-STREAK-002 | Log at least one activity on two game days in a row. | Streak goes from 1 to 2\. | Not Run |
| TC-STREAK-002 | REQ-STREAK-002 | Complete activity twice in the same day. | Streak increases only once that day. | Not Run |
| TC-STREAK-003 | REQ-STREAK-001 | Skip a full game day with no activity and no Grace held. | Streak resets. Personal best is kept. | Not Run |
| TC-STREAK-004 | REQ-STREAK-003 | Waits for the mobile app. Reach the at-risk time of day with no activity logged. | Streak-at-risk warning appears. | Not Run |
| TC-STREAK-005 | REQ-STREAK-004 | Log on 3 days in a row to earn Ilyra's Grace, then miss a day. | The Grace is used automatically. The streak continues, and the missed day doesn't add to the count. | Not Run |
| TC-STREAK-006 | REQ-STREAK-005 | View Character Sheet. | Current streak is displayed. | Not Run |
| TC-STREAK-007 | REQ-STREAK-002 | Log an activity at 11:58 PM, then another at 12:02 AM local time, answering no to the late-night question. | Counted as two separate game days (the day changes at midnight), based on the user's time zone, not the server's. The sleep schedule doesn't move the day change. | Not Run |
| TC-STREAK-008 | REQ-STREAK-004 | Earn a first Grace with 3 marks in a row, then mark 6 more days in a row. | A second Grace is earned on day 9\. The next one needs 12 more marks. | Not Run |
| TC-STREAK-009 | REQ-STREAK-004 | While holding 2 Graces with 7 of 12 marks toward the next one, miss a day. | One Grace is used and the requirement drops to 6, so a Grace is earned straight away. The player still holds 2, with 1 mark toward the next 12, and the streak count doesn't change. | Not Run |
| TC-STREAK-010 | REQ-TIME-002 | Between 12:00 and 3:00 AM, log an activity and answer yes to "It's late. Did this happen on \[date\]?", then log another and answer no. Log once more after 3:00 AM. | The first log counts for the day that just ended (its streak, daily limits and quests), and the second counts for today. After 3:00 AM no question is asked. (Round 4\) | Not Run |
| TC-STREAK-011 | REQ-STREAK-001 | Check in as Decent, then Good, then Rough, then skip a day. | Well Rested\! shows 2 after the first two days are judged. The Rough day is a miss, and so is the day with no check-in. Days before the first check-in don't count as misses. | Not Run |
| TC-STREAK-012 | REQ-STREAK-001 | Log 30 minutes of Gym on 3 days in one week. The next week, log it on 2 days and twice on one of them. | Forged Weekly\! is hidden until the first week is judged on Monday, then shows 1 week. The second week has only 2 sessions, so the streak ends, because no Grace is held yet. | Not Run |
| TC-STREAK-013 | REQ-STREAK-006 | With a 2-day streak and a day not ended, open the app the next morning, then again an hour later and on a second device. Repeat with streaks of 3, 7, 30 and 100 days, and the day after a streak ends. | The question about yesterday comes first, then the login screen, then the other morning questions. It shows once per game day, also on a second device. The fire grows on days 3, 7, 30 and 100, and is small again after a break. Opening the app doesn't mark the day or earn XP. With no streak running, it shows an unlit brazier that invites the player to light it with a log. | Not Run |
| TC-STREAK-014 | REQ-STREAK-007 | From Round 12, in place of TC-STREAK-012. In one week, log 10 minutes of yoga, a tennis match and 10 push-ups on three different days. The next week, log yoga on 2 days, a 4-minute walk on a third and guitar on a fourth. | The first week earns a mark: yoga, tennis and push-ups each make a day. The second week has only 2 days, because 4 minutes isn't enough and guitar isn't physical. Weeks judged before R12.1 keep their result, and the streak carries on. Searching "gym" finds Weight training. | Not Run |
| TC-SOUND-001 | REQ-LOOK-004, REQ-STREAK-006 | Open the app for the first time in a day, wait, then tap to enter. Tap Begin the day and look around, then stop the song. Open the app again later, then finish End the day. Repeat on a device set to reduce motion. | Nothing plays before the tap. The tap opens the doors with a heavy sound, shows the streak fire and starts the song, which keeps playing until it ends or the player stops it. The doors don't show again that day. End the day opens them into the hall, with the achievement shelf. With reduced motion, the doors are already open after the tap. | Not Run |
| TC-SOUND-002 | REQ-LOOK-004 | Finish a quest that levels the character up and unlocks an achievement, then log something else. Open the character sheet and quest log at 8:00 AM and 10:00 PM. Turn off each kind of sound in Settings, then switch to another app. | Each of the four moments has its sound, and ordinary taps have none. The character sheet sounds like morning, then like night, and the quest log like a library. Each switch turns off only its own sound, and stays off the next day. Sound pauses when the app is in the background. | Not Run |
| TC-BUFF-001 | REQ-BUFF-001, REQ-BUFF-003 | Earn Well Rested with a Good check-in, then complete a 20 XP quest. | Reward is 22 XP (+10%). XpLog records the multiplier. | Not Run |
| TC-BUFF-002 | REQ-BUFF-002, REQ-BUFF-004 | Trigger a debuff (e.g. Burnout Warning) and complete a quest. | Debuff effect is applied as defined. For Burnout Warning, a Moderate Career log the next day gives 9 mastery XP instead of 10 (with no diminishing returns), and quest XP doesn't change. | Not Run |
| TC-BUFF-003 | REQ-BUFF-005 | View Character Sheet with one buff and one debuff active. | Both are shown with time remaining. | Not Run |
| TC-BUFF-004 | REQ-BUFF-006 | Let a buff's duration pass, then complete a quest. | Buff no longer displays and no longer modifies XP. | Not Run |
| TC-BUFF-005 | REQ-BUFF-001, REQ-BUFF-003 | Log 10 minutes of meditation, then a Moderate study session, then 10 more minutes of meditation an hour later. | The first meditation isn't boosted, and the study session is: 11 mastery XP instead of 10 (with no diminishing returns). The second meditation restarts the 4 hours and doesn't stack. | Not Run |
| TC-BUFF-006 | REQ-BUFF-003 | With Well Rested at \+15%, Energized and Nourished active, log a Heavy run as a player whose Physical pool still has room for all of it. | The buffs add up to \+35%, but the log gets \+25%: 25 mastery XP instead of 20\. With Overtrained active too, it gets \+15%: 23\. | Not Run |
| TC-BUFF-007 | REQ-BUFF-001, REQ-LOG-001 | Log 10 minutes of meditation, then a Moderate study session. Delete the meditation. | Focused Mind is gone, and the study log's mastery XP is worked out again without it. A completed quest keeps its XP, because Focused Mind changes only mastery XP. | Not Run |
| TC-BUFF-008 | REQ-BUFF-002, REQ-BUFF-004 | As a beginner, log a 90-minute Heavy gym session. The next day, log a Heavy strength workout with no buffs active. | Overtrained lasts all of the next day. The Heavy strength log's mastery XP is 10% lower, taken off after diminishing returns, and Strength earns 25% fewer points that day. Other attributes aren't changed. | Not Run |
| TC-BUFF-009 | REQ-BUFF-006 | With no other buffs and no diminishing returns, log a Moderate study session done at 10:00 AM and a Moderate coding session done at 1:00 PM. At 9:00 PM, log breathwork done at 8:00 AM. | Centered counts from 8:00 AM to noon. The 10:00 AM session goes from 10 to 11 mastery XP, and the 1:00 PM session stays at 10\. Centered isn't active in the evening. | Not Run |
| TC-BUFF-010 | REQ-BUFF-006, REQ-LOG-001 | Complete a 20 XP quest at full pay with a log done at 10:00 AM and no buffs active. That evening, log breathwork done at 8:00 AM. Then delete the breathwork. | The quest's XP goes from 20 to 21, because Centered was active when its last log was done. Before the delete, the app warns that the quest loses 1 XP. After it, the quest is back at 20 XP and is still complete. | Not Run |
| TC-SLEEP-001 | REQ-BUFF-001 | At Level 2, check in once with each rating, on four different days. Then open the app as a Level 1 player. | Rough gives nothing. Decent, Good and Great give Well Rested at \+5%, \+10% and \+15%, with 5, 10 and 20 Sleep mastery XP. At Level 1 no check-in is offered. | Not Run |
| TC-SLEEP-002 | REQ-BUFF-001 | At Level 2, open the app at 1:00 AM, then at 8:00 AM. Skip the check-in, then do it at 9:00 PM. | Before 3:00 AM no check-in is offered. After it, the check-in shows after the streaks. Skipping it leaves it on the character sheet until midnight. | Not Run |
| TC-SLEEP-003 | REQ-BUFF-001 | Check in as Great, log an activity, then change the rating to Decent. | The buff goes from \+15% to \+5% from then on, and earlier XP stays. Sleep mastery XP goes from 20 to 5\. | Not Run |
| TC-CUR-001 | REQ-CUR-001, REQ-CUR-003 | Later phase, not run for the MVP. View Character Sheet as a new user. | Currency balance shows (starting value as defined). | Not Run |
| TC-CUR-002 | REQ-CUR-002 | Later phase, not run for the MVP. Complete a quest that awards currency. | Balance increases by the listed amount. | Not Run |
| TC-CUR-003 | REQ-CUR-004, REQ-CUR-005 | Later phase, not run for the MVP. Spend currency on a quest reroll. | Balance decreases by the reroll cost and new quests appear. | Not Run |
| TC-CUR-004 | REQ-CUR-006 | Later phase, not run for the MVP. Try to spend more currency than the balance. | Purchase is refused with a clear message. Balance unchanged, never below zero. | Not Run |
| TC-CHECKIN-001 | Roadmap Phase 5 | Complete the Morning Focus check-in. | Priorities are saved and shown for the day. | Not Run |
| TC-CHECKIN-002 | Roadmap Phase 5 | Complete the Evening Review. | Wins, obstacles and reflections are saved to that day's record. | Not Run |

## **Data Persistence (Run Every Phase)**

| Test ID | Covers | Steps | Expected Result | Status |
| :---- | :---- | :---- | :---- | :---- |
| TC-DATA-001 | REQ-DATA-001, REQ-DATA-002 | Record level, XP, skills, achievements, quest history and buffs. Log out and back in. | Every value matches. | Not Run |
| TC-DATA-002 | REQ-DATA-003 | Redeploy the app (or restart the server) after earning achievements. | No achievements or milestones are lost. | Not Run |
| TC-DATA-003 | REQ-ACCOUNT-004 | Log in on a second device or browser. | Same progression state as the first device. | Not Run |

## **MVP Acceptance Run (End-to-End)**

This script mirrors the 12 MVP Success Criteria. Run it on the live deployment at the end of Phase 6, over two real calendar days.

> 1. Create a new account and log in.  
> 2. View the new character on the Character Sheet.  
> 3. Pick a quest card and complete it. Keep picking from each new offer until quests from three different categories are done.  
> 4. Confirm a new offer is dealt after each completion.  
> 5. Confirm character XP increased.  
> 6. Confirm the matching skills leveled or gained XP.  
> 7. Confirm at least one achievement unlocked.  
> 8. Log an activity in the logout log and confirm it appears in the day's running total.  
> 9. Log an activity to start a streak.  
> 10. Confirm recommended quests reflect the categories you accepted.  
> 11. Earn a buff and confirm it changes an XP reward.  
> 12. Return the next day, log in, and confirm everything carried over and the streak continues.

## **Open Questions Blocking Tests**

These tests can't give a firm pass or fail until the values are decided in the design docs.

> * **Quest types:** RESOLVED 11/29/2026. Standard and Elite are the MVP quest types, and Milestone quests are a later phase. Rules are in \[PROGRESSION\]QUEST\_SYSTEM. Quest upgrades (Uncommon, Rare, Epic) are in the MVP and covered by the TC-UPG tests.  
> * **Skill XP curve:** no XP thresholds exist yet for skill levels 1 to 50 (blocks TC-SKILL-005).  
> * **XP split:** RESOLVED 11/29/2026. A completed quest gives character XP only. Skill XP comes from the activity logs that progress it (\[PROGRESSION\]QUEST\_SYSTEM).  
> * **Minimum daily activity:** RESOLVED 12/04/2026. At least one logged activity in the game day (\[PROGRESSION\]STREAK\_SYSTEM).  
> * **Streak-at-risk time: PROPOSED 11/30/2026. The logout prompt near bedtime doubles as the warning when the day isn't marked yet. It needs notifications, which come with the mobile app (decided 12/27/2026).**  
> * **Currency values:** moved to a later phase on 11/24/2026. The TC-CUR tests are kept for that phase and are not run for the MVP. Streak protection no longer needs currency: RESOLVED 11/30/2026, Ilyra's Grace is earned through streaks (\[PROGRESSION\]STREAK\_SYSTEM).  
> * **Buff durations and stacking:** RESOLVED 12/24/2026. Durations are on the Effects tab of the catalog spreadsheet. Different buffs add up to at most \+25% XP, and the same buff refreshes its timer.  
> * **Debuff triggers:** RESOLVED 12/24/2026. 10 or more hours of focused work logged in a day causes Burnout Warning the next day (Effects tab).  
> * **Exploration rate:** RESOLVED 11/29/2026. 10% of quest cards come from the discovery group (see \[PROGRESSION\]ADAPTIVE\_QUESTING\_SYSTEM).

## **Change Log**

> * 12/04/2026: v0.3. Minimum daily activity resolved: at least one logged activity in the game day (\[PROGRESSION\]STREAK\_SYSTEM).  
> * 12/07/2026: v0.4. TC-STREAK-010 rewritten for the late-night question that comes with midnight days (\[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES, Round 4).  
> * 12/14/2026: v0.5. TC-STREAK-007 and TC-LOG-003 rewritten for midnight days: the day changes at midnight, and the day that just ended stays open for corrections until 3:00 AM.  
> * 12/15/2026: v0.6. TC-QUEST-008 tests stale quests instead of the new-day choice (B-060), and TC-LOG-002 tests a log edit that undoes a completed quest instead of a locked log (B-048).  
> * 12/24/2026: v0.7. TC-QUEST-020 to 023 test modifying cards, the daily fresh quests question, skill cards and activities that wait to be chosen. TC-SKILL-009 tests hidden mastery. TC-QUEST-004, 008, 010 and 011 match 3 rerolls a day in each slot (decided 12/24/2026).  
> * 12/24/2026: v0.8. Buff durations, stacking and the Burnout Warning trigger resolved, and TC-BUFF-001 names the check-in rating (decided 12/24/2026).  
> * 12/24/2026: v0.9. TC-QUEST-021 covers cards from an earlier day. TC-QUEST-024 tests one active quest per activity, and TC-QUEST-025 tests the maximum target (decided 12/24/2026).  
> * 12/24/2026: v0.10. TC-QUEST-020 checks the mentor line of a modified card, and TC-QUEST-026 tests cards from an attribute on later days (decided 12/24/2026).  
> * 12/24/2026: v0.11. Round 6 tests: TC-BUFF-002 is specific, TC-BUFF-005 to 008 test buff timing, the cap, edits and Overtrained, TC-SLEEP-001 to 003 test the check-in, and TC-STREAK-011 and 012 test the named streaks. TC-QUEST-027 tests an undone quest that returns (decided 12/24/2026).  
> * 12/25/2026: v0.12. Round 7 tests: TC-QUEST-028 to 033 test the Elite timer, the 3-day wait, projects, Elite cards and full pay, and TC-UPG-005 to 009 test the exercise limitation, the rarity cap, unanswered offers, Epic Elite quests and cards that are already heavier. TC-QUEST-009 and 011 are specific (decided 12/25/2026).  
> * 12/25/2026: v0.13. TC-LOG-004 and 005 test when an activity was done, and TC-BUFF-009 and 010 test buffs that go by that time. TC-QUEST-017 and TC-BUFF-007 match (B-083, decided 12/25/2026).  
> * 12/26/2026: v0.14. TC-LOG-006 and 007 test one entry per activity and the last amount, and TC-QUEST-034 tests a target that picks the version (B-084 and B-085, decided 12/26/2026).  
> * 12/26/2026: v0.15. TC-UPG-007 tests an upgrade offer answered before the quest starts, and TC-UPG-010 tests a related activity that's also its own quest (decided 12/26/2026). TC-QUEST-032 starts with no Guitar card on show.  
> * 12/27/2026: v0.16. TC-INT-001 to 003 and TC-REC-001 to 003 are on hold with interest scores, and TC-QUEST-008, TC-UPG-004 and TC-DATA-001 no longer check them (decided 12/27/2026). TC-UPG-010 starts with the stretching card on show.  
> * 12/27/2026: v0.17. TC-STREAK-004 waits for the mobile app, with all notifications (decided 12/27/2026).  
> * 12/27/2026: v0.18. TC-FINISH-001 to 006 are new, for finishing yesterday's logout in Round 9 (decided 12/27/2026).  
> * 12/28/2026: v0.19. TC-UNLOCK-001 to 003, TC-TITLE-001 and 002, TC-RECAP-001, TC-FOCUS-001 and 002, TC-FADE-001 to 003 and TC-CODEX-001 are new, for Round 10 (decided 12/28/2026).  
> * 12/28/2026: v0.20. TC-CODEX-001 follows the Codex to Level 5 and covers the order with Elite quests (decided 12/28/2026).  
> * 12/28/2026: v0.21. TC-AVATAR-001 and 002, TC-LOOK-001, TC-ICON-001, TC-LOG-008, TC-REWARD-001 and 002 and TC-STREAK-013 are new, for Round 11 (decided 12/28/2026).  
> * 12/28/2026: v0.22. TC-STREAK-013 covers the unlit brazier (decided 12/28/2026).  
> * 12/28/2026: v0.23. TC-OWN-001 to 004, TC-UNLOCK-004, TC-RECAP-002 and TC-STREAK-014 are new, for Round 12\. TC-STREAK-014 replaces TC-STREAK-012 once R12.1 is built (decided 12/28/2026).  
> * 12/28/2026: v0.24. TC-SOUND-001 and 002 are new, for the guild doors, music and sound in Round 12 (decided 12/28/2026).  
> * 12/28/2026: v0.25. TC-LOOK-002 is new, for shorter text (R11.6, decided 12/28/2026).