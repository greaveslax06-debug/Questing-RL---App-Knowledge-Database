<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1ndU3gexQ4dQl1cCxYCPHFiJfge6R1KfFtljpXJd01NY/edit | Exported 2027-01-02 -->

# **Sleep System**

Version: 0.11  
Status: Draft. Direction decided 11/30/2026. Built in Round 6\.  
Last Updated: 01/02/2027  
Owner: Travis  
Related: \[PROGRESSION\]STREAK\_SYSTEM, \[PRODUCT\]LOGOUT\_RITUAL, \[PRODUCT\]CHARACTER\_CREATION, \[PROGRESSION\]ATTRIBUTES, \[PRODUCT\]ACTIVITY\_CATALOG, \[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES

## **Purpose**

Sleep is its own system, not a regular activity. A player can't sleep on cue during the day, so sleep doesn't fit quests. Instead, last night's sleep sets how the character starts the day (a buff), builds the Sleep skill, and has its own streak.

## **Sleep Schedule**

> * At character creation the player sets a usual bedtime and wake time, for example 11:00 PM and 8:00 AM. This is a standing target, not something logged each night.  
> * It's easy to change in settings, for a player who wants to aim for a different sleep cycle.  
> * It doesn't move the game day, which runs from midnight to midnight (\[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES). It doesn't end the day either: a day the player didn't end closes at 3:00 AM for everyone (\[PRODUCT\]LOGOUT\_RITUAL). Bedtime and wake time do nothing until the mobile app's reminders (decided 12/27/2026). What they'll drive:  
  * A prompt to end the day near bedtime, with the mobile app.  
  * A login reminder a little after wake time, if notifications are on. Notifications come with the mobile app (decided 12/27/2026).

## **Morning Sleep Check-In**

> * At the first login of the day, the player records how they slept. Players never enter bedtimes or wake times. The player's current streaks show first, then the check-in. From Round 9, the question about finishing yesterday comes before both (\[PRODUCT\]LOGOUT\_RITUAL, decided 12/27/2026). The daily fresh quests question waits until the player opens the quest log (\[PROGRESSION\]QUEST\_SYSTEM, decided 12/24/2026).  
> * It starts at Level 2, together with buffs and debuffs (\[PROGRESSION\]LEVEL\_UNLOCKS, decided 12/24/2026).  
> * It opens at 3:00 AM, so a player who is still up after midnight isn't asked about sleep they haven't had yet. It's asked once a day. An X in the corner puts it away for the rest of the day, which means no Well Rested buff and a miss for the Well Rested\! streak (decided 01/02/2027, replacing the 12/24/2026 rule that kept it on the character sheet until midnight). Closing the app without answering isn't an answer, so the next visit that day asks again.  
> * Until sleep data can be imported, the check-in is a one-tap rating: Rough, Decent, Good or Great (decided 12/15/2026). Once sleep data is imported, a sleep score sets the rating (proposed: over 80 is Decent, over 85 Good and over 90 Great).  
> * Later (post-MVP), sleep data is imported from apps such as Samsung Health, Health Connect or Apple Health and sets the score automatically. The rating stays as a fallback.  
> * One check-in per day. The first rating is final for the day, so its rewards are never given twice (EX-STREAK-004, decided 01/02/2027).  
> * Once it's answered or put away, nothing about the question shows on the character sheet. The Well Rested buff and the Well Rested\! streak still show there (decided 01/02/2027).

## **What Sleep Gives**

> * **The day's buff,** from the check-in: Decent, Good and Great each give a buff, with better sleep giving more, and a rough night gives nothing, with no debuff (decided 12/15/2026). The buff is Well Rested, for the rest of the day: \+5% XP from everything for Decent, \+10% for Good and \+15% for Great (decided 12/24/2026). "XP from everything" means character and mastery XP from quests and activity logs (\[PROGRESSION\]BUFFS\_DEBUFFS).  
> * **Sleep mastery XP** from the check-in, and no Vitality (decided 12/15/2026, replacing the 11/30/2026 rule). Decent gives 5, Good gives 10 and Great gives 20\. Rough gives none (decided 12/24/2026). It always pays these amounts: no buff or debuff changes it (decided 12/24/2026). Like all mastery, it stays hidden until Sleep is in a skill slot (\[PROGRESSION\]CHARACTER\_AND\_MASTERY). A check-in of Decent or better can start the Sleep skill at Mastery 1, the way a first log does.  
> * **The Well Rested\! streak:** a mark for every night with a check-in of Decent or better (\[PROGRESSION\]STREAK\_SYSTEM). A day with no check-in is a miss (decided 12/24/2026), and so is a day when the question was closed with the X (decided 01/02/2027). The streak counts from the player's first check-in, so nobody starts with missed nights (decided 12/24/2026).

## **Sleep and Quests**

> * Sleep and naps are never dealt as quests, because a player can't sleep on cue (decided 12/02/2026).  
> * A night's sleep is recorded only by the morning check-in, not the activity log, and the Sleep activity is retired (decided 12/15/2026). Naps can still be logged during the day.  
> * Activities that support sleep, such as the wind-down routine, being in bed on time and morning light, stay in the Sleep skill and can be dealt as quests like any other activity (decided 12/15/2026, replacing the 12/02/2026 rule that kept them out of quests).

## **Open Decisions**

> * Rating scale: decided 12/15/2026 (Rough, Decent, Good, Great).  
> * Buffs: decided 12/24/2026 (Well Rested at \+5%, \+10% or \+15%). A rough night gives nothing (decided 12/15/2026).  
> * Sleep mastery XP for each rating: decided 12/24/2026 (5, 10 and 20, the retired Sleep activity's rewards).  
> * A day with no check-in: decided 12/24/2026. It's a miss for the Well Rested\! streak, and the X closes the check-in for the day (decided 01/02/2027).  
> * Which import source comes first, for example Samsung Health through Health Connect.

## **Change Log**

> * 11/30/2026: v0.1 created. Sleep is its own system: a standing sleep schedule set at character creation, a morning check-in instead of logging sleep, a buff from the sleep score, Sleep skill XP and Vitality from the check-in, the Well Rested\! streak and no sleep quests. Sleep data import planned after the MVP.  
> * 12/03/2026: v0.2. No Sleep skill activity is a quest, including wind-down, bedtime and morning light.  
> * 12/15/2026: v0.3. Sleep and naps are still never quests, but activities that support sleep (morning light, the wind-down routine and being in bed on time) can be dealt as quests (B-061, decided 12/15/2026).  
> * 12/15/2026: v0.4. The Sleep activity is retired; sleep comes only from the morning check-in. The check-in is Rough, Decent, Good or Great, gives a buff for Decent or better plus Sleep mastery XP, and no longer gives Vitality. A rough night gives nothing (decided 12/15/2026).  
> * 12/24/2026: v0.5. Well Rested gives \+5%, \+10% or \+15% XP and the check-in gives 5, 10 or 20 Sleep mastery XP, for Decent, Good and Great. A day with no check-in is a miss for the Well Rested\! streak. Streaks show before the check-in at login (decided 12/24/2026). The sleep schedule no longer moves the game day, as decided 12/07/2026.  
> * 12/24/2026: v0.6. Details for Round 6: the check-in starts at Level 2, opens at 3:00 AM and stays open until midnight. A changed rating changes the buff from then on and corrects the Sleep mastery XP. The Well Rested\! streak counts from the first check-in (decided 12/24/2026).  
> * 12/25/2026: v0.7. Two rules built in R6.4 are confirmed: a check-in of Decent or better can start the Sleep skill, and an achievement earned through a rating stays if the rating is lowered (decided 12/25/2026).  
> * 12/27/2026: v0.8. The login reminder waits for the mobile app (decided 12/27/2026).  
> * 12/27/2026: v0.9. Automatic logout no longer uses bedtime, so the sleep schedule does nothing until the mobile app's reminders. The question about finishing yesterday comes before the check-in (decided 12/27/2026).  
> * 01/02/2027: v0.10. The check-in is asked once a day and the first rating is final. Not now puts it away for the day, and nothing about the question stays on the character sheet (B-106, decided 01/02/2027). It comes in R13.6c.  
> * 01/02/2027: v0.11. An X in the corner of the question takes the place of Not now (B-106, decided 01/02/2027).