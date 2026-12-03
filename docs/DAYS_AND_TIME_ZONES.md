<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/16kE7fr5zuXzIIC2-0_kie1IOVjXgv-n2FKHuyXGnnRs/edit | Exported 2026-12-03 -->

# **Days and Time Zones**

Version: 0.3  
Status: Draft  
Last Updated: 12/03/2026  
Owner: Travis  
Related: \[PRODUCT\]CHARACTER\_CREATION, \[PROGRESSION\]QUEST\_SYSTEM, \[PROGRESSION\]STREAK\_SYSTEM, \[PROGRESSION\]SLEEP\_SYSTEM, \[PRODUCT\]LOGOUT\_RITUAL, \[QA\]EXPLOIT\_AND\_ABUSE\_CHECKLIST

## **Purpose**

Many rules depend on "today": daily limits, the new-day quest choice, streaks and the sleep check-in. This document defines a player's day, how time zones work and which day-change effects need timed jobs.

## **Time Zone**

> * Each player has a time zone, stored as a named zone such as America/New\_York, not as a fixed offset. Daylight saving time is then handled automatically.  
> * It's detected from the device at character creation and confirmed by the player.  
> * It can be changed in settings. A change takes effect at the next day change (EX-STREAK-002). Until then it's waiting, and the player can cancel it or replace it at no cost, since nothing has taken effect yet. The once-per-day limit counts only changes that take effect. Saving the same values again shows "Nothing changed" instead of an error (decided 12/03/2026).

## **The Game Day**

> * A player's day changes halfway through their sleep schedule, not at midnight. With a bedtime of 11:00 PM and a wake time of 7:00 AM, the day changes at 3:00 AM. With 11:00 PM and 8:00 AM, it changes at 3:30 AM.  
> * Late-night logs and a 12:30 AM logout therefore count toward the day they belong to.  
> * It also works for shift workers: sleeping from 8:00 AM to 4:00 PM puts the day change at noon.  
> * If no sleep schedule is set, the day changes at 4:00 AM.  
> * Each game day has a game date: the calendar date the day started on.  
> * Changing the sleep schedule or time zone takes effect at the next day change and never reopens a past day.  
> * A game day lasts at least 20 hours. If a change would make the first day under the new settings shorter than that, the day runs on to the following day change instead, so it can last up to about 44 hours. Game dates never repeat or go backwards (decided 12/02/2026). Daylight saving days of 23 or 25 hours are fine.

## **Weeks**

A week runs Monday to Sunday by game date. Weekly streaks use it. Elite quests keep their own 7-day timer, which starts when the quest is picked.

## **Server Rules**

> * The server's clock, plus the player's stored time zone and sleep schedule, decide the game date of every action. The app never sends a date or time (EX-STREAK-001, EX-STREAK-003).  
> * All timestamps are stored in UTC. They're converted to the player's time zone only to work out the game date and for display.

## **What Happens at the Day Change**

Most day-change effects don't need timed jobs. The server works them out the next time the player opens the app or sends a request:

> * Daily limits, such as the rewarded logs per activity and the daily cap on character XP from activities, are counted per game date.  
> * New-day choice: at the first app open of a new game day, the player can keep or swap each unfinished Standard quest.  
> * Streak periods are judged for every day since the last visit.  
> * Elite quest expiry is checked against the expiry time whenever quests are loaded.  
> * The sleep check-in is offered at the first login of the day (after the vertical slice).  
> * Automatic logout can also be worked out on the next visit: a session still open a little after bedtime is treated as logged out at that time.

## **Timed Jobs**

Only actions that must reach a player who isn't using the app need timed jobs. All of them are notifications and come after the vertical slice:

> * The logout prompt near bedtime, which also serves as the streak-at-risk reminder.  
> * The login reminder a little after wake time, if enabled.

## **Data Needed**

> * User: timeZone (named zone), bedtime and wakeTime (times of day).  
> * Pending changes to time zone or sleep schedule, with the game date they take effect.

## **Open Decisions**

> * Is 20 hours the right minimum day length?

## **Change Log**

> * 11/30/2026: v0.1 created. Days follow the player's named time zone. The day changes halfway through the sleep schedule (4:00 AM by default). Time zone and schedule changes take effect at the next day change, once per day, with a 20-hour minimum day. Day-change effects are worked out on the next request; only notifications need timed jobs.  
> * 12/03/2026: v0.2. A day that would be shorter than 20 hours after a settings change runs on to the following day change (up to about 44 hours).  
> * 12/03/2026: v0.3. A waiting change can be cancelled or replaced. Only changes that take effect count toward the once-per-day limit. Saving the same values shows "Nothing changed".