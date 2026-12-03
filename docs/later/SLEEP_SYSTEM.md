<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1ndU3gexQ4dQl1cCxYCPHFiJfge6R1KfFtljpXJd01NY/edit | Exported 2026-12-03 -->

# **Sleep System**

Version: 0.2  
Status: Draft. Direction decided 11/30/2026. Not in the vertical slice; details will be designed after it.  
Last Updated: 12/03/2026  
Owner: Travis  
Related: \[PROGRESSION\]STREAK\_SYSTEM, \[PRODUCT\]LOGOUT\_RITUAL, \[PRODUCT\]CHARACTER\_CREATION, \[PROGRESSION\]ATTRIBUTES, \[PRODUCT\]ACTIVITY\_CATALOG, \[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES

## **Purpose**

Sleep is its own system, not a regular activity. A player can't sleep on cue during the day, so sleep doesn't fit quests. Instead, last night's sleep sets how the character starts the day (a buff), builds the Sleep skill and Vitality, and has its own streak.

## **Sleep Schedule**

> * At character creation the player sets a usual bedtime and wake time, for example 11:00 PM and 8:00 AM. This is a standing target, not something logged each night.  
> * It's easy to change in settings, for a player who wants to aim for a different sleep cycle.  
> * What it drives:  
  * A prompt to log out near bedtime.  
  * Automatic logout a little after bedtime (\[PRODUCT\]LOGOUT\_RITUAL, Future Phase A).  
  * A login reminder a little after wake time, if notifications are on.  
  * When the game day changes: halfway through the schedule (\[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES).

## **Morning Sleep Check-In**

> * At the first login of the day, the player records how they slept. Players never enter bedtimes or wake times.  
> * Until sleep data can be imported, the check-in is a one-tap rating that sets the sleep score: Poor, Moderate or Good (proposed).  
> * Later (post-MVP), sleep data is imported from apps such as Samsung Health, Health Connect or Apple Health and sets the score automatically. The rating stays as a fallback.  
> * One check-in per day. It can be edited until the day changes, but its rewards are never given twice (EX-STREAK-004).

## **What Sleep Gives**

> * **The day's buff,** from the sleep score. Good gives Well Rested. Moderate and Poor are open decisions (see below).  
> * **Sleep skill XP and Vitality** from the check-in (decided 11/30/2026). Amounts are still to be set.  
> * **The Well Rested\! streak:** a mark for every night with a sleep score of Moderate or better (\[PROGRESSION\]STREAK\_SYSTEM).

## **No Sleep Quests**

> * No activity of the Sleep skill is ever dealt as a quest, including the ones that support sleep (decided 12/02/2026).  
> * A night's sleep is recorded only by the morning check-in, not the activity log. Naps can still be logged during the day.  
> * Activities that support sleep, such as the wind-down routine, being in bed on time and morning light, stay regular activities: they can be logged and give XP, but aren't dealt as quests.

## **Open Decisions**

> * Rating scale: three levels (Poor, Moderate, Good) or more?  
> * Buffs for Moderate (a smaller Rested buff?) and Poor (nothing, or a mild debuff such as Tired?).  
> * Sleep skill XP and Vitality for each score. Proposed starting point: the catalog's sleep rewards (HLT\_SLEEP) by score.  
> * Is a day with no check-in a miss for the Well Rested\! streak? Proposed: yes, but the check-in stays open until the day changes.  
> * Which import source comes first, for example Samsung Health through Health Connect.

## **Change Log**

> * 11/30/2026: v0.1 created. Sleep is its own system: a standing sleep schedule set at character creation, a morning check-in instead of logging sleep, a buff from the sleep score, Sleep skill XP and Vitality from the check-in, the Well Rested\! streak and no sleep quests. Sleep data import planned after the MVP.  
> * 12/03/2026: v0.2. No Sleep skill activity is a quest, including wind-down, bedtime and morning light.