<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1ndU3gexQ4dQl1cCxYCPHFiJfge6R1KfFtljpXJd01NY/edit | Exported 2026-12-20 -->

# **Sleep System**

Version: 0.4  
Status: Draft. Direction decided 11/30/2026. Not in the vertical slice; details will be designed after it.  
Last Updated: 12/15/2026  
Owner: Travis  
Related: \[PROGRESSION\]STREAK\_SYSTEM, \[PRODUCT\]LOGOUT\_RITUAL, \[PRODUCT\]CHARACTER\_CREATION, \[PROGRESSION\]ATTRIBUTES, \[PRODUCT\]ACTIVITY\_CATALOG, \[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES

## **Purpose**

Sleep is its own system, not a regular activity. A player can't sleep on cue during the day, so sleep doesn't fit quests. Instead, last night's sleep sets how the character starts the day (a buff), builds the Sleep skill, and has its own streak.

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
> * Until sleep data can be imported, the check-in is a one-tap rating: Rough, Decent, Good or Great (decided 12/15/2026). Once sleep data is imported, a sleep score sets the rating (proposed: over 80 is Decent, over 85 Good and over 90 Great).  
> * Later (post-MVP), sleep data is imported from apps such as Samsung Health, Health Connect or Apple Health and sets the score automatically. The rating stays as a fallback.  
> * One check-in per day. It can be edited until the day changes, but its rewards are never given twice (EX-STREAK-004).

## **What Sleep Gives**

> * **The day's buff,** from the check-in: Decent, Good and Great each give a buff, with better sleep giving more, and a rough night gives nothing, with no debuff (decided 12/15/2026). Which buffs, and how strong, is set in Round 6\.  
> * **Sleep mastery XP** from the check-in, and no Vitality (decided 12/15/2026, replacing the 11/30/2026 rule). Amounts are still to be set.  
> * **The Well Rested\! streak:** a mark for every night with a check-in of Decent or better (\[PROGRESSION\]STREAK\_SYSTEM).

## **Sleep and Quests**

> * Sleep and naps are never dealt as quests, because a player can't sleep on cue (decided 12/02/2026).  
> * A night's sleep is recorded only by the morning check-in, not the activity log, and the Sleep activity is retired (decided 12/15/2026). Naps can still be logged during the day.  
> * Activities that support sleep, such as the wind-down routine, being in bed on time and morning light, stay in the Sleep skill and can be dealt as quests like any other activity (decided 12/15/2026, replacing the 12/02/2026 rule that kept them out of quests).

## **Open Decisions**

> * Rating scale: decided 12/15/2026 (Rough, Decent, Good, Great).  
> * Buffs: a rough night gives nothing (decided 12/15/2026). Which buffs Decent, Good and Great give, and how strong, is still open (Round 6).  
> * Sleep mastery XP for each rating. Proposed starting point: the retired Sleep activity's rewards (HLT\_SLEEP) by rating.  
> * Is a day with no check-in a miss for the Well Rested\! streak? Proposed: yes, but the check-in stays open until the day changes.  
> * Which import source comes first, for example Samsung Health through Health Connect.

## **Change Log**

> * 11/30/2026: v0.1 created. Sleep is its own system: a standing sleep schedule set at character creation, a morning check-in instead of logging sleep, a buff from the sleep score, Sleep skill XP and Vitality from the check-in, the Well Rested\! streak and no sleep quests. Sleep data import planned after the MVP.  
> * 12/03/2026: v0.2. No Sleep skill activity is a quest, including wind-down, bedtime and morning light.  
> * 12/15/2026: v0.3. Sleep and naps are still never quests, but activities that support sleep (morning light, the wind-down routine and being in bed on time) can be dealt as quests (B-061, decided 12/15/2026).  
> * 12/15/2026: v0.4. The Sleep activity is retired; sleep comes only from the morning check-in. The check-in is Rough, Decent, Good or Great, gives a buff for Decent or better plus Sleep mastery XP, and no longer gives Vitality. A rough night gives nothing (decided 12/15/2026).