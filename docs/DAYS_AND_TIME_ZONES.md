<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/16kE7fr5zuXzIIC2-0_kie1IOVjXgv-n2FKHuyXGnnRs/edit | Exported 2026-12-29 -->

# **Days and Time Zones**

Version: 0.14  
Status: Draft  
Last Updated: 12/29/2026  
Owner: Travis  
Related: \[PRODUCT\]CHARACTER\_CREATION, \[PROGRESSION\]QUEST\_SYSTEM, \[PROGRESSION\]STREAK\_SYSTEM, \[PROGRESSION\]SLEEP\_SYSTEM, \[PRODUCT\]LOGOUT\_RITUAL, \[QA\]EXPLOIT\_AND\_ABUSE\_CHECKLIST

## **Purpose**

Many rules depend on "today": daily limits, the fresh quests question, streaks and the sleep check-in. This document defines a player's day, how time zones work and which day-change effects need timed jobs.

## **Time Zone**

> * Each player has a time zone, stored as a named zone such as America/New\_York, not as a fixed offset. Daylight saving time is then handled automatically.  
> * It comes from the player's phone: it's detected at character creation and checked again at each visit. When the phone's time zone differs from the saved one, the new one applies straight away and the app says so in one line, for example "Your time zone is now America/Chicago" (decided 12/07/2026).  
> * Game dates never go backward. If a new time zone would put the player on a date they've already had, they stay on their current date until that date comes round in the new zone. If it skips a date (a move far east), the skipped date is passed over: it's neither marked nor missed for streaks (\[PROGRESSION\]STREAK\_SYSTEM) and never offered for Missed Day Entry. For finishing yesterday's logout, "yesterday" is then the last date the player had (decided 12/27/2026).  
> * If the time zone changes during the late-night window, the day that just ended closes with the change and the late-night question is no longer asked for it, even if it's before 3:00 AM in the new zone. If the move itself takes the player past midnight, the question can still name the day they were on (decided 12/11/2026).

## **The Game Day**

> * A player's day runs from midnight to midnight in their time zone (decided 12/07/2026). Each day has a game date: its calendar date.  
> * Late-night window: from 12:00 AM to 3:00 AM, logging asks "It's late. Did this happen on Monday, December 7?", naming the day that just ended. Yes: the log counts for that day, with its quests, daily limits and streak, as if it had been logged before midnight. No: it counts for the new day. After 3:00 AM nothing is asked. Picking a time before midnight for the log answers the question with a yes, so it's asked only when the time is left at Now (decided 12/25/2026). A picked time after midnight, such as 12:20 AM, counts for the new day without a question (as built in R7.1b). The window's end is a setting in config.ts.  
> * During the window the player can still change or delete the logs of the day that just ended.  
> * A late-night log counts toward the quests that were active before midnight, not toward a quest picked after it.  
> * The sleep schedule (bedtime and wake time) is still set at character creation and in settings, but it doesn't move the day. It does nothing until the mobile app's reminders: the logout prompt near bedtime and the login reminder after wake time (\[PRODUCT\]LOGOUT\_RITUAL, decided 12/27/2026). A change applies straight away.  
> * Honor system: a player could answer yes for something done after midnight. That's accepted, the same as Missed Day Entry, because the window is short and the app reflects the player's real life.  
> * Built in Round 4\. Before that, the day changed halfway through the sleep schedule (the v0.3 rules in the change log).

## **Weeks**

A week runs Monday to Sunday by game date. Weekly streaks use it. Elite quests keep their own 7-day timer, counted in game dates. The day of the pick doesn't count, and the timer ends when the 7th day after it closes at 3:00 AM: a quest picked on a Friday runs through the next Friday (decided 12/25/2026).

## **Server Rules**

> * The server's clock and the player's time zone decide the game date of every action. The app never sends a date. For a log, it can send the time the activity was done, and the server refuses a time in the future or outside the days still open (decided 12/25/2026). In the late-night window it also sends the player's yes or no (EX-STREAK-001, EX-STREAK-003, EX-ACT-004).  
> * All timestamps are stored in UTC. They're converted to the player's time zone only to work out the game date and for display.

## **What Happens at the Day Change**

Most day-change effects don't need timed jobs. The server works them out the next time the player opens the app or sends a request:

> * Daily limits, such as the rewarded logs per activity and the daily cap on character XP from activities, are counted per game date.  
> * Fresh quests: the first time the player opens the quest log on a new game day with cards from an earlier day in an open slot, it asks "Want fresh quests for today?" (\[PROGRESSION\]QUEST\_SYSTEM). The daily keep-or-swap choice was retired 12/14/2026, and stale quests take its place. Both changes are built in the quest round.  
> * Streak periods are judged for every day since the last visit, once each day's late-night window has closed.  
> * Elite quests end by game date, once their last day has closed. From Round 9, one whose last day was yesterday waits while yesterday can still be finished, until midnight at the latest (decided 12/27/2026). After a completed Elite quest, its slot gets new cards 3 game days later: finished on Monday, new cards from midnight on Thursday. Both are checked whenever quests are loaded (decided 12/25/2026). Both dates are fixed when they're set, so a date skipped by a time zone change still counts, unlike for stale quests (decided 12/25/2026).  
> * The sleep check-in is offered at the first login of the day from 3:00 AM on, after the player's current streaks (Round 6, decided 12/24/2026).  
> * Automatic logout (Round 9): a day the player didn't end is ended at 3:00 AM, when it closes, and the server works this out on the next visit. The player can finish it until midnight (\[PRODUCT\]LOGOUT\_RITUAL, decided 12/27/2026). From Round 12, the log form lists the 3 days before today instead, from the server's own list (B-100, decided 12/29/2026).

## **Timed Jobs**

Only actions that must reach a player who isn't using the app need timed jobs. All of them are notifications and come with the mobile app (decided 12/27/2026):

> * The logout prompt near bedtime, which also serves as the streak-at-risk reminder.  
> * The login reminder a little after wake time, if enabled.

## **Data Needed**

> * User: timeZone (named zone), bedtime and wakeTime (times of day).  
> * Pending settings changes are no longer needed from Round 4, so their fields can be removed then.

## **Open Decisions**

> * Is 3:00 AM the right end for the late-night window? It's the starting point (decided 12/07/2026) and a setting, so it can be tuned.

## **Change Log**

> * 11/30/2026: v0.1 created. Days follow the player's named time zone. The day changes halfway through the sleep schedule (4:00 AM by default). Time zone and schedule changes take effect at the next day change, once per day, with a 20-hour minimum day. Day-change effects are worked out on the next request; only notifications need timed jobs.  
> * 12/03/2026: v0.2. A day that would be shorter than 20 hours after a settings change runs on to the following day change (up to about 44 hours).  
> * 12/03/2026: v0.3. A waiting change can be cancelled or replaced. Only changes that take effect count toward the once-per-day limit. Saving the same values shows "Nothing changed".  
> * 12/07/2026: v0.4. Days run from midnight to midnight, with a late-night window to 3:00 AM in which a log can count for the day that just ended. The time zone comes from the phone and applies straight away; game dates never go backward, and a skipped date is passed over. The sleep schedule no longer moves the day and is used for suggestions only. This replaces the day change halfway through sleep, waiting settings changes and the 20-hour minimum day. Built in Round 4\.  
> * 12/12/2026: v0.5. A time zone change during the late-night window closes the day that just ended, and the late-night question is no longer asked for it. If the move itself takes the player past midnight, the question can still name the day they were on (decided 12/11/2026).  
> * 12/24/2026: v0.6. What Happens at the Day Change now has the daily fresh quests question in place of the retired keep-or-swap choice, and the sleep check-in follows the streaks at login (decided 12/24/2026).  
> * 12/24/2026: v0.7. The fresh quests question is asked only when an open slot has cards from an earlier day (decided 12/24/2026).  
> * 12/24/2026: v0.8. The sleep check-in opens at 3:00 AM and stays open until midnight (decided 12/24/2026).  
> * 12/25/2026: v0.9. An Elite quest's timer ends when the 7th day after the pick closes, and a completed Elite quest's slot waits 3 game days for new cards (decided 12/25/2026).  
> * 12/25/2026: v0.10. A log can have the time the activity was done, and a time before midnight answers the late-night question (B-083, decided 12/25/2026).  
> * 12/26/2026: v0.11. Elite dates stay fixed when a time zone change skips a date (decided 12/25/2026), and a picked time after midnight counts for the new day.  
> * 12/27/2026: v0.12. Timed jobs wait for the mobile app, with all notifications (decided 12/27/2026).  
> * 12/27/2026: v0.13. A day the player didn't end closes at 3:00 AM for everyone, not an hour after bedtime, and can be finished until midnight. An Elite quest on its last day waits for it (decided 12/27/2026).  
> * 12/29/2026: v0.14. From Round 12, the log form can log for any of the 3 days before today (B-100, decided 12/29/2026).