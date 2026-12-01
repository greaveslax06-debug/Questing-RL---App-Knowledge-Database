<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1IjObOTXR9tV_YRWLA06xN7iqo4oisHcOr9znevJnK7I/edit | Exported 2026-12-01 -->

# **Logout Ritual**

Version: 0.4  
**Status:** Draft  
Last Updated: 11/30/2026  
**Owner:** Travis  
**Related:** [\[PRODUCT\]ACTIVITY\_CATALOG](https://docs.google.com/document/d/1IcxU-UVlSA1vQXd38m4ZQQS6CN2XtIwVCiNsK9BJdag/edit), [\[PRODUCT\]CORE\_DESIGN\_PRINCIPLES](https://docs.google.com/document/d/1NcxW5eoDpkytSCMkMYHIOmqkvvq8BPd2bvaUUP6ZiVQ/edit), [\[QA\]EXPLOIT\_AND\_ABUSE\_CHECKLIST](https://docs.google.com/document/d/1Mff8GoEUoDtLl7OWNuKBG0i-ib1Yyk-TG_TCfQHtaK4/edit)

## **Purpose**

Logging out of Questing RL ends the player's day, the way logging out of an MMO ends a play session. Core Design Principle \#2 calls for a logout ritual instead of a habit review. This document covers what happens when a player logs out, and how the ritual will grow after the MVP.

## **MVP: Manual Logout**

> * When the player logs out, the logout log opens first and asks "What else did you do today?"  
> * The player can log activities that weren't part of a quest, using quick picks, the category dropdown or "Help me find it" search. Rules for logging, rewards and repeat activities are in \[PRODUCT\]ACTIVITY\_CATALOG.  
> * Skipping is always allowed and costs nothing.  
> * After the logout log, the player is logged out.

**Known MVP limitation:** a player who closes the app without logging out never sees the logout log for that day. Quests completed during the day still count. Only the extra activities go unlogged. The future phases below fix this.

## **Future Phase A (Post-MVP): Automatic Logout with Entered Bedtime**

### **Bedtime**

> * The player's sleep schedule (bedtime and wake time) is set at character creation and can be changed in settings. It's a standing target, not something logged each night (\[PROGRESSION\]SLEEP\_SYSTEM).  
> * Bedtime uses the player's account time zone.  
> * **Logout prompt:** shortly before bedtime, the app prompts the player to log out. If the day isn't marked for the main streak yet, the prompt says so (\[PROGRESSION\]STREAK\_SYSTEM).

### **Automatic logout**

> * If the player is still logged in one hour after bedtime, the app logs them out automatically.  
> * The server records that the logout was automatic and when it happened.

### **Next login**

> * The app tells the player they were logged out automatically: "You were automatically logged out at 11:30 PM last night."  
> * It asks whether they want to finish yesterday's logout before starting today.  
> * **Yes:** the logout log opens for the previous day. Anything logged is dated to that day by the server, and counts toward quests that were active that day.  
> * **Skip:** the player goes straight into today's login.  
> * Either way, the normal login for the new day follows.  
> * **Login reminder:** if notifications are on, a reminder is sent a little after the player's wake time.

## **Future Phase B (Post-MVP): Bedtime from the Device**

> * Read bedtime from the player's device or sleep settings instead of asking for it, for example the phone's bedtime or sleep schedule, or a connected wearable.  
> * The player can still override it manually.  
> * If no device bedtime is available, fall back to the bedtime the player entered in Phase A.

## **Rules for Finishing Yesterday's Logout**

> * Only available after an automatic logout. A player who logged out normally already had their logout log.  
> * Only for the day right before, and only once. It can't be reopened later.  
> * The server assigns the previous day's date. The app never sends a date.  
> * All normal logging limits apply to that day, including the per-activity daily reward limit and the daily character XP cap.  
> * **Counts as if it was done on time.** Activities logged count toward the quests that were active that day, save yesterday's streak and build attributes, with full rewards. The app reflects the player's real life, not when they remembered to log it.  
> * **Offered only at a login on the** next game day**.** For example, if the player is automatically logged out on day 3, doesn't log in on day 4 and logs in on day 5, day 3's logout can no longer be finished and day 4 was never opened. Both days can be filled in with Missed Day Entry instead.

## **Missed Day Entry**

Missed Day Entry lets a player record what they did on a day the app didn't capture: a day they never opened the app, or a late logout they didn't finish in time. Real life still happened on those days, so the character should still reflect it, but quests stay tied to the days they were active.

> * **What it gives:** the day's streak is kept if the entered activities meet the streak requirement, and attribute points are earned using the normal per-day attribute rules. The logs are saved to the player's history and count toward interest scores.  
> * **What it doesn't give:** no quest credit. Quests that were active that day aren't completed or advanced. Character XP and skill XP are proposed to be left out too (see Open Decisions).  
> * **Which days:** the app lists the eligible missed days and the player picks one. The server sets the date from that list. The app never sends a date.  
> * **Once per day:** each missed day can be entered once and can't be reopened afterward.  
> * **Same limits:** every normal logging limit applies to that day, including the maximum amount per log and the per-activity daily reward limit.  
> * **Where it lives:** a "Fill in a missed day" option at login when eligible days exist, and in the logout log.

## **Data Needed (Phase A)**

> * User: bedtime and wake time (times of day), set at character creation. Time zone is already stored.  
> * A record of each automatic logout and whether the player finished or skipped that day's logout.

## **Before Building**

> * Exploit checks for finishing a late logout and for Missed Day Entry are in section 9 of \[QA\]EXPLOIT\_AND\_ABUSE\_CHECKLIST (EX-BACKFILL-001 to EX-BACKFILL-006).

## **Open Decisions**

> * **Streaks:** decided 11/24/2026. Yes. A finished late logout counts as if it was done on time, so it can save yesterday's streak. The app reflects the player's real life: if they went to the gym, they have the gym streak whether or not they logged it that night.  
> * **Quests:** decided 11/24/2026. Updated 11/29/2026. Activities logged when finishing yesterday's logout count toward the quests that were active that day, with full rewards. Quests no longer reset each day (see \[PROGRESSION\]QUEST\_SYSTEM).  
> * **Sleep schedule changes:** decided 11/24/2026, updated 11/30/2026. The player can change it at any time. Because it also sets when the game day changes, a change takes effect at the next day change (\[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES). The server still sets the date of every log, so a change can't reopen an older day.  
> * **Missed Day Entry phase:** MVP or post-MVP? In the MVP there is no automatic logout, so Missed Day Entry would be the only way to recover a day the player didn't log.  
> * **Missed Day Entry rewards:** proposed no character XP and no skill XP, only streaks and attribute points. Interest scores and activity history still record the logs.  
> * **Missed Day Entry window:** how far back can a player enter a day? Proposed: up to 7 days.

## **Change Log**

> * 11/22/2026: v0.1 created. Manual logout log in the MVP. Automatic logout one hour after bedtime, with the option to finish yesterday's logout at next login, planned as Future Phase A. Bedtime from the device planned as Future Phase B.  
> * 11/24/2026: v0.2. Finishing yesterday's logout now counts as if it was done on time (saves streaks, completes yesterday's daily quests). It's offered only at a login on the next calendar day. Bedtime can change any time. Missed Day Entry added for older days: no quest credit, but it keeps streaks and builds attributes.  
> * 11/29/2026: v0.3. Quests no longer reset daily (see \[PROGRESSION\]QUEST\_SYSTEM), so finishing yesterday's logout counts toward the quests that were active that day. Missed Day Entry still gives no quest credit.  
> * 11/30/2026: v0.4. Bedtime is now part of a sleep schedule (bedtime and wake time) set at character creation. Phase A adds a logout prompt before bedtime and a login reminder after wake time. Schedule changes take effect at the next day change.