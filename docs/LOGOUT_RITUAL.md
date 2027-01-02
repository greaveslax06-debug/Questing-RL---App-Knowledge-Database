<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1IjObOTXR9tV_YRWLA06xN7iqo4oisHcOr9znevJnK7I/edit | Exported 2027-01-02 -->

# **Logout Ritual**

Version: 0.25  
**Status:** Draft  
Last Updated: 01/02/2027  
**Owner:** Travis  
**Related:** [\[PRODUCT\]ACTIVITY\_CATALOG](https://docs.google.com/document/d/1IcxU-UVlSA1vQXd38m4ZQQS6CN2XtIwVCiNsK9BJdag/edit), [\[PRODUCT\]CORE\_DESIGN\_PRINCIPLES](https://docs.google.com/document/d/1NcxW5eoDpkytSCMkMYHIOmqkvvq8BPd2bvaUUP6ZiVQ/edit), [\[QA\]EXPLOIT\_AND\_ABUSE\_CHECKLIST](https://docs.google.com/document/d/1Mff8GoEUoDtLl7OWNuKBG0i-ib1Yyk-TG_TCfQHtaK4/edit)

## **Purpose**

Logging out of Questing RL ends the player's day, the way logging out of an MMO ends a play session. Core Design Principle \#2 calls for a logout ritual instead of a habit review. This document covers what happens when a player logs out, and how the ritual will grow after the MVP.

## **MVP: End the Day (Round 4\)**

> * **End the day:** the player ends their day with an "End the day" button, which opens with the day recap, then the logout log, which asks "What else did you do today?" It doesn't sign them out: they stay signed in, so there's no Google sign-in each morning (decided 12/09/2026). Signing out stays a separate account option. From Round 13, finishing End the day opens the guild doors into the hall (B-095, decided 12/30/2026). Its shelf shows the character's 7 newest achievements, and an orb for each attribute shows how balanced the player is (\[PROGRESSION\]ATTRIBUTES, B-098). The hall can also be visited at any time from the Achievements page (decided 12/30/2026).  
> * **Day recap:** End the day opens with a recap of the day so far: quests completed and quests that moved forward, every activity logged, and the XP and achievements earned. "What else did you do today?" comes after it. Each activity added there has the time it was done, which starts at Now and can be set to earlier that day (decided 12/25/2026). Buffs and debuffs join the recap in Round 6\. From Round 10, it also shows how the day's focus quests went (\[PROGRESSION\]LEVEL\_UNLOCKS, decided 12/28/2026).  
> * The day's journey, in Round 13, after the hall's orbs (B-093 and B-098, decided 12/30/2026): one orb of dark glass glides across the day from morning to night. Each activity waits ahead on the path as a small light in its attribute's color. When the orb reaches it, at the time it was done, that color pours into the orb, brighter for a bigger gain. Level-ups, finished quests and achievements are big bursts, each with its own look, and they play together when they come from the same activity (approved 12/31/2026). At night the guild doors open, the orb flies into the hall and splits into the six attribute orbs, and the ones trained that day brighten. It takes about 10 seconds, and a tap skips it. A busy day moves faster, not longer. A day with one log is a single glowing color, and a day with nothing logged skips the journey. Activities done after midnight, in the late-night window, wait at the end of the path, under the stars (decided 12/30/2026).  
> * When the journey plays (decided 12/29/2026): at End the day, after "What else did you do today?", as the close of the day, so activities added there are part of it. When the day ended by itself, it plays the next time the app opens, before the morning's doors. The player can watch it again from the hall until the next day ends, with "See your day again" under "Welcome home" (decided 12/31/2026). With reduced motion, the finished hall shows straight away (decided 12/30/2026).  
> * The player can log activities that weren't part of a quest, using quick picks, the category dropdown or "Help me find it" search. Rules for logging, rewards and repeat activities are in \[PRODUCT\]ACTIVITY\_CATALOG.  
> * Skipping is always allowed and costs nothing.  
> * After the logout log, a short close sums up the day, such as the XP earned, quests completed and the streak. Logging still works afterward: ending the day doesn't lock it. The day counts as ended once the player reaches the close. Between 12:00 and 3:00 AM, the late-night question is asked once, before the logout log, and its answer covers every log made in it. A yes after 3:00 AM is refused, because that day has closed (decided 12/14/2026).

**Known MVP limitation:** a player who never taps End the day doesn't see the logout log for that day. Their logs, quests and streak still count. A log made between midnight and 3:00 AM can still count for the day before (\[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES), and Missed Day Entry covers days that weren't logged. Automatic logout (Phase A) comes in Round 9\.

## **Phase A (Round 9): Automatic Logout**

### **Bedtime**

> * The player's sleep schedule (bedtime and wake time) is set at character creation and can be changed in settings. It's a standing target, not something logged each night (\[PROGRESSION\]SLEEP\_SYSTEM).  
> * Bedtime uses the player's account time zone. It doesn't end the day: bedtime and wake time do nothing until the mobile app's reminders (decided 12/27/2026).  
> * **Logout prompt:** comes with the mobile app, not in Round 9 (decided 12/27/2026). Shortly before bedtime, the app prompts the player to log out. If the day isn't marked for the main streak yet, the prompt says so (\[PROGRESSION\]STREAK\_SYSTEM).

### **Automatic logout**

> * If the player hasn't ended the day by 3:00 AM, when it closes anyway, the app ends it for them. The time is the same for everyone (decided 12/27/2026, replacing one hour after bedtime). Ending a day locks nothing and logs count until 3:00 AM, so bedtime only changed the time named in the message, and it broke for daytime bedtimes, such as a night-shift player's.  
> * The server records that the logout was automatic and when it happened.

### **Next login**

> * The app tells the player their day was ended automatically. The message names the day, not a time: "Anything to add? Did something Monday that isn't logged? It still counts." (decided 12/27/2026, shorter from R11.6).  
> * It asks whether they want to finish yesterday's logout before starting today. This question comes first: before the player's streaks, any news that yesterday broke a streak or used a Grace, the sleep check-in and the stale quest question (decided 12/27/2026).  
> * **Yes:** yesterday's recap opens, then the logout log for that day. Anything logged is dated to that day by the server, and counts toward quests that were active that day.  
> * **Skip:** the player goes straight into today's login. Skip only puts the question away: a "Finish yesterday" link stays on the character sheet until midnight (decided 12/27/2026).  
> * Either way, the normal login for the new day follows.  
> * **Login reminder:** comes with the mobile app, not in Round 9 (decided 12/27/2026). If notifications are on, a reminder is sent a little after the player's wake time.

## **Future Phase B (Post-MVP): Bedtime from the Device**

> * Read bedtime from the player's device or sleep settings instead of asking for it, for example the phone's bedtime or sleep schedule, or a connected wearable.  
> * The player can still override it manually.  
> * If no device bedtime is available, fall back to the bedtime the player entered.

## **Logging for Another Day (Round 12\)**

> * The log form's question "When did you finish?" gets an Another day button. It lists the 3 days before today, and the player logs an activity there the same way as any other (B-100, decided 12/29/2026).  
> * It replaces Missed Day Entry and finishing yesterday's logout, with their screens, links and reminders, and the rule that a day can be filled in only once. The two sections below describe the app until then.  
> * What it gives: full rewards within that day's limits, the day's streak mark (a Grace used that day is given back, and a streak the day broke is restored), and quest credit. A log counts toward any quest that was active when the activity was done, on all 3 days (decided 12/29/2026).  
> * The time: it starts at the end of the day picked, so the log counts toward every quest that was active then. The player can pick morning, afternoon or another time that day instead.  
> * Fixing mistakes: a log added to an earlier day can be changed or deleted for 2 hours after it's saved. After that it's final (decided 12/29/2026). The form says so in one short line before saving. Changing or deleting one works that day out again, its streak and quests included, with the usual warning before anything is taken back. That includes the personal best and any streak achievement the log earned. Deleting the log that finished an Elite quest, once its time is up, ends the quest and deals new cards (decided 12/29/2026).  
> * The nudge: when nothing was logged yesterday, the first visit of the day says "Nothing logged yesterday. Add something?" It opens the log form with yesterday picked. If yesterday has a log, or was ended with End the day, nothing is asked, and there are no other reminders (decided 12/29/2026). Logging something for yesterday settles the question, even if that log is deleted later (as built in R12.0).  
> * The nudge comes first in the morning, before any news that a streak broke, as the question about yesterday does now (decided 12/29/2026). An X in the corner puts it away for the day (decided 01/02/2027, in place of a Not now button), and a sleep check-in alone doesn't count as something logged (decided 12/29/2026).  
> * A day ended with End the day can still be added to (decided 12/29/2026). The server lists the days, never one before the character was created or one skipped by a time zone change. The 2 hours run past midnight, even when the day has left the list (decided 12/29/2026).  
> * Activities added to yesterday earn buffs and debuffs as if logged on time. Older days earn none and aren't changed by any (decided 12/29/2026). A sleep check-in can't be filled in. These are today's rules.  
> * An Elite quest whose last day was yesterday waits until midnight, and logs for any of the 3 listed days can complete it. Today's logs can't (decided 12/29/2026). One that ended earlier doesn't come back. A dropped quest gets no credit, and a quest finished this way counts as finished on the day the activity was done (decided 12/29/2026).  
> * End the day, its recap and the late-night question stay as they are. The logout log has no Another day button (decided 12/29/2026).  
> * The day the player picks stays picked for the next log, until they pick another or leave the screen (as built in R12.0).

## **Rules for Finishing Yesterday's Logout (Round 9\)**

> * Only available after an automatic logout, so it comes with Phase A in Round 9 (decided 12/09/2026). A player who ended their day already had their logout log. Any other yesterday can be finished, even one the player never opened the app on, as long as their character existed that day (decided 12/27/2026).  
> * Only for the day right before, until midnight, and only once. Skipping doesn't use it up, but once finished it can't be reopened (decided 12/27/2026).  
> * Everything added is saved together, up to 30 activities. A review shows the list before it saves, and nothing can be changed afterward. Adding nothing still finishes the day (decided 12/27/2026).  
> * After a time zone change that skips a date, "yesterday" is the last date the player had (decided 12/27/2026).  
> * When it can be finished, as built in Round 9: never between 12:00 and 3:00 AM, because the day that just ended is still open. A yesterday already filled in with Missed Day Entry can't be finished too, and a screen left open past midnight can't finish the next day by mistake.  
> * Time zone changes, as built in Round 9: a move west lets the day be finished as soon as it closes, even before 3:00 AM, and a change after midnight closes the day at once. An added activity's time can't be before a quest picked that day, or later than now.  
> * Effects, as built in Round 9: added activities earn buffs and debuffs by the player's level now. Their debuffs lower only what's logged later today, never what today's logs were already paid.  
> * On screen, as built in Round 9: Escape counts as Skip, quest, achievement and mastery moments show on the close, and an upgrade question waits until the morning's questions and news are done.  
> * The server assigns the previous day's date. The app never sends a date.  
> * An added activity's time starts at the end of yesterday, so it counts toward every quest that was active then. The player can still pick morning, afternoon or another time that day. The time matters because a log counts toward a quest only if it was done after the quest was picked, and buffs depend on it too (decided 12/27/2026).  
> * An Elite quest whose last day was yesterday waits while yesterday can still be finished, instead of ending at 3:00 AM. Yesterday's activities can complete it, but today's can't. If they don't, it ends when yesterday is finished or at midnight (decided 12/27/2026, \[PROGRESSION\]QUEST\_SYSTEM).  
> * All normal logging limits apply to that day, including the per-activity daily reward limit and the daily character XP cap.  
> * **Counts as if it was done on time.** Activities logged count toward the quests that were active that day, save yesterday's streak and build attributes, with full rewards. The app reflects the player's real life, not when they remembered to log it. The activities earn buffs and debuffs, and are changed by them, as if logged on time. A quest dropped since then gets no credit. An Elite quest completed this way counts as finished yesterday, so its slot's 3-day wait starts from yesterday (decided 12/27/2026).  
> * **Offered only at a login on the** next game day**.** For example, if the player ends neither day 3 nor day 4 and comes back on day 5, only day 4 can be finished. Day 3 can be filled in with Missed Day Entry instead (decided 12/27/2026).

## **Missed Day Entry**

Missed Day Entry lets a player record what they did on a day the app didn't capture: a day they never opened the app, or a late logout they didn't finish in time. Real life still happened on those days, so the character should still reflect it, but quests stay tied to the days they were active.

> * **What it gives:** full rewards, as if the activities had been logged on that day (decided 12/09/2026): character XP and mastery XP within that day's limits, the day's streak mark (a Grace used that day is given back, and a streak the day broke is restored: \[PROGRESSION\]STREAK\_SYSTEM), and any achievements or level-ups that follow. Attribute points join from Round 5\. The logs are saved to the player's history and count toward interest scores. Every activity earns mastery XP for its skill, whether or not the skill is in a slot. Mastery for a skill that isn't in a slot stays hidden until the player slots it (decided 12/22/2026, \[PROGRESSION\]CHARACTER\_AND\_MASTERY).  
> * **What it doesn't give:** quest credit. Quests that were active that day aren't completed or advanced. It also gives no buffs or debuffs, isn't changed by any, and can't fill in a sleep check-in (decided 12/24/2026).  
> * **Which days:** the app lists the eligible days and the player picks one. A day is eligible if it's one of the 3 days before today (decided 12/09/2026), its late-night window has closed, it's on or after the day the character was created, it wasn't ended with End the day, and it hasn't been filled in already. Dates passed over by a time zone change are never listed. From Round 9, yesterday isn't listed while it can still be finished, and a finished day never is. One left unfinished is listed from midnight (decided 12/27/2026). The server sets the date from that list; the app never sends a date. A day that already has logs is still eligible unless it was ended, so a player who doesn't use End the day will see the option most days (decided 12/12/2026).  
> * **Once per day:** each missed day can be entered once and can't be reopened afterward. All of its activities are saved together, and they can't be changed or deleted once saved (decided 12/12/2026). One entry holds up to 30 activities, a limit on the size of the request rather than a game rule. An achievement an entry earns counts in that day's XP record but shows today as the date earned (decided 12/14/2026).  
> * **Same limits:** every normal logging limit applies to that day, including the maximum amount per log, the per-activity daily reward limit and the daily character XP cap, shared with any logs the day already has.  
> * **Where it lives:** a "Fill in a missed day" option on the character sheet when eligible days exist, and in the logout log.

## **Data Needed**

> * User: bedtime and wake time (times of day), set at character creation. Time zone is already stored.  
> * A record of whether the player finished yesterday or skipped the question, one per character per day (Round 9). A day with no End the day record was ended automatically, so nothing needs to record which days the app was opened (decided 12/27/2026).  
> * A record of each day ended with End the day, and of each day filled in through Missed Day Entry, one per character per day (Round 4).  
> * Logs entered through Missed Day Entry are marked as such, so they never count toward quests (Round 4).

## **Before Building**

> * Exploit checks for finishing a late logout and for Missed Day Entry are in section 9 of \[QA\]EXPLOIT\_AND\_ABUSE\_CHECKLIST (EX-BACKFILL-001 to EX-BACKFILL-006).

## **Open Decisions**

> * **Streaks:** decided 11/24/2026. Yes. A finished late logout counts as if it was done on time, so it can save yesterday's streak. The app reflects the player's real life: if they went to the gym, they have the gym streak whether or not they logged it that night.  
> * **Quests:** decided 11/24/2026. Updated 11/29/2026. Activities logged when finishing yesterday's logout count toward the quests that were active that day, with full rewards. Quests no longer reset each day (see \[PROGRESSION\]QUEST\_SYSTEM).  
> * **Sleep schedule changes:** decided 11/24/2026, updated 12/07/2026. The player can change it at any time, and the change applies straight away. It no longer moves the day, which runs from midnight to midnight (\[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES).  
> * **Missed Day Entry phase:** decided 12/09/2026. In the MVP, built in Round 4\.  
> * **Missed Day Entry rewards:** decided 12/09/2026. Full rewards, including character and mastery XP, within the day's normal limits. Still no quest credit.  
> * **Missed Day Entry window:** decided 12/09/2026. The 3 days before today.  
> * **Missed Day Entry details:** decided 12/12/2026. Mastery XP goes to every skill logged, whether or not it's in a slot (changed 12/22/2026). Days that already have logs can be filled in unless they were ended. Saved entries are final.  
> * **Logout:** decided 12/09/2026. In the MVP, logging out means End the day: the logout log runs and the player stays signed in.

## **Change Log**

> * 11/22/2026: v0.1 created. Manual logout log in the MVP. Automatic logout one hour after bedtime, with the option to finish yesterday's logout at next login, planned as Future Phase A. Bedtime from the device planned as Future Phase B.  
> * 11/24/2026: v0.2. Finishing yesterday's logout now counts as if it was done on time (saves streaks, completes yesterday's daily quests). It's offered only at a login on the next calendar day. Bedtime can change any time. Missed Day Entry added for older days: no quest credit, but it keeps streaks and builds attributes.  
> * 11/29/2026: v0.3. Quests no longer reset daily (see \[PROGRESSION\]QUEST\_SYSTEM), so finishing yesterday's logout counts toward the quests that were active that day. Missed Day Entry still gives no quest credit.  
> * 11/30/2026: v0.4. Bedtime is now part of a sleep schedule (bedtime and wake time) set at character creation. Phase A adds a logout prompt before bedtime and a login reminder after wake time. Schedule changes take effect at the next day change.  
> * 12/09/2026: v0.5. The MVP logout is End the day: the logout log runs and the player stays signed in. Missed Day Entry is in the MVP (Round 4), with full rewards except quest credit, for the 3 days before today. Finishing yesterday's logout moves to Round 9 with automatic logout (Phase A). Sleep schedule changes apply straight away.  
> * 12/12/2026: v0.6. End the day opens with a day recap (quests completed and moved forward, every activity logged, XP and achievements earned) before "What else did you do today?". Buffs and debuffs join the recap in Round 6\.  
> * 12/12/2026: v0.7. Missed Day Entry details from the Round 4 build: mastery XP follows the skill slots at the time of saving, days that already have logs can be filled in unless they were ended, and saved entries can't be changed or deleted.  
> * 12/14/2026: v0.8. From the Round 4 build: the day counts as ended at the close, the late-night question is asked once before the logout log, a yes after 3:00 AM is refused, one missed-day entry holds up to 30 activities, and an achievement it earns shows today's date.  
> * 12/24/2026: v0.9. Missed Day Entry gives mastery XP to every skill logged, whether or not it's in a slot, and it stays hidden until the skill is slotted (decided 12/22/2026).  
> * 12/24/2026: v0.10. Missed Day Entry gives no buffs or debuffs (decided 12/24/2026).  
> * 12/25/2026: v0.11. Activities added in the logout log can have the time they were done (B-083, decided 12/25/2026).  
> * 12/27/2026: v0.12. Notifications wait for the mobile app, so the logout prompt and the login reminder aren't in Round 9\. Automatic logout and finishing yesterday's logout still are (decided 12/27/2026).  
> * 12/27/2026: v0.13. Round 9 decided: a day the player didn't end closes at 3:00 AM for everyone, yesterday can be finished until midnight even after Skip, an added activity starts at the end of yesterday, and an Elite quest on its last day waits. Any yesterday can be finished, even one the player never opened the app on. The question comes first in the morning, and everything is reviewed and saved once (decided 12/27/2026).  
> * 12/28/2026: v0.14. The day recap shows the daily focus from Round 10 (decided 12/28/2026), and details from the R9 build.  
> * 12/28/2026: v0.15. From Round 12, finishing End the day opens the guild doors into the hall, where the character's achievements stand on a shelf. The morning's doors open the other way, onto the streak fire (B-091 and B-095, decided 12/28/2026).  
> * 12/29/2026: v0.16. In a later round, the hall also holds an orb for each attribute (B-098, decided 12/29/2026). The question about yesterday gets shorter wording from R11.6 (B-096). From Round 12, any of the last 3 days can be logged from the log form, in place of Missed Day Entry and finishing yesterday (B-100, decided 12/29/2026).  
> * 12/29/2026: v0.17. Added the day's journey, for a later round (B-093, decided 12/29/2026).  
> * 12/29/2026: v0.18. The day's journey plays after "What else did you do today?", and activities wait on the path as lights (B-093, decided 12/29/2026).  
> * 12/29/2026: v0.19. Four rules for logging on another day are decided: the morning's order, days already ended, buffs, and Elite quests (B-100).  
> * 12/29/2026: v0.20. The last rules for logging on another day are decided: Not now, a sleep check-in alone, the 2 hours past midnight, dropped quests, and the day a quest counts as finished (B-100).  
> * 12/29/2026: v0.21. Rules decided while R12.0 was built: no morning question after End the day, which logs can complete an Elite quest that ended yesterday, what deleting a late log takes back, and no Another day button in the logout log (B-100, decided 12/29/2026).  
> * 12/30/2026: v0.22. The guild doors, the hall with its orbs and the day's journey all come in Round 13\. The hall can be visited from the Achievements page, and the last proposals are decided: late-night logs, watching the journey again and reduced motion (B-093, B-095 and B-098, decided 12/30/2026).  
> * 12/31/2026: v0.23. Where the player watches the journey again, and a burst of its own for a finished quest, a level-up and an achievement (B-093, decided 12/31/2026).  
> * 01/02/2027: v0.24. Skip is no longer compared to the sleep check-in, which now leaves the character sheet (B-106, decided 01/02/2027).  
> * 01/02/2027: v0.25. The question about yesterday closes with an X in place of Not now (B-106, decided 01/02/2027). It comes in R13.6c.