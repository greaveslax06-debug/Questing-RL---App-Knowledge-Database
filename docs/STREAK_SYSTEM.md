<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1S71BH5WKFyU2W_3uVXoLx-tP3KSqnU6UQSTljaUdXzY/edit | Exported 2026-12-30 -->

# **Streak System**

Version: 0.23  
Status: Draft  
Last Updated: 12/30/2026  
Owner: Travis  
Related: \[PROGRESSION\]ACHIEVEMENT\_SYSTEM, \[PROGRESSION\]SLEEP\_SYSTEM, \[PROGRESSION\]QUEST\_SYSTEM, \[PRODUCT\]LOGOUT\_RITUAL, \[PROGRESSION\]CURRENCIES, \[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES

## **Purpose**

Streaks reward showing up consistently. They should never feel like a trap. Missing a day now and then is part of real life, so the game forgives occasional misses with Ilyra's Grace and saves its best rewards for steady consistency.

## **What a Streak Is**

Each streak has:

> * **Name:** for example "Well Rested\!"  
> * **Condition:** what has to happen, for example a sleep score of Moderate or better.  
> * **Period:** a day or a week.  
> * **Target:** how many times per period. Most daily streaks need 1\. "3 active days a week" needs 3\.  
> * **Active message:** shown while the streak is going, for example "Well Rested\! You have been getting good sleep every night."  
> * **Broken message:** shown when it ends, and always gentle, for example "Your Well Rested streak ended at 12 nights. Tonight is a fresh start."

## **Marks**

> * Each period that meets the condition earns a mark, and the streak count goes up by 1\.  
> * A period is judged when it ends: at the day change for daily streaks, and at the end of Sunday for weekly streaks, in the player's time zone (\[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES). Until then it's still open, never a miss. A day isn't judged until its late-night window closes at 3:00 AM, because a log made after midnight can still count for it (decided 12/07/2026).  
> * Meeting the condition more than once in a period still earns one mark.  
> * A calendar date skipped when the player's time zone moves east is passed over: it's neither marked nor missed, so it uses no Grace and never shows up for Missed Day Entry (decided 12/07/2026).

## **Streaks in the MVP**

> * **The main streak:** a game day with at least one logged activity (decided 12/04/2026). Any log counts, even one past the daily reward limits or for a skill that isn't in a slot. A log deleted before the day change no longer counts. This is the streak tracked by the 3, 7, 30, 100 and 365-day achievements in \[PROGRESSION\]ACHIEVEMENT\_SYSTEM.  
> * **Named streaks** such as Well Rested\! and "3 active days a week" follow the same rules. For Well Rested\!, a day with no sleep check-in is a miss (decided 12/24/2026). It counts from the player's first check-in, and Missed Day Entry can't fill in a check-in. The MVP has two named streaks, Well Rested\! and Forged Weekly\! (see Weekly Streaks), and both come in Round 6 (decided 12/24/2026). Streak achievements follow only the main streak.

## **Ilyra's Grace**

Ilyra, goddess of the dawn, gives a second chance to those who keep showing up. One Grace covers one missed period without breaking the streak.

### **Earning Grace**

Marks in a row earn Grace. The first takes 3 marks. After that, each Grace takes longer, depending on how many the player is already holding:

| Grace held now | Marks needed for the next one |
| :---- | :---- |
| 0 | 3 |
| 1 | 6 |
| 2 | 12 |
| 3 | 21 |
| 4 | 33 |
| 5 | 48 |

Each step adds 3 more marks than the step before (+3, \+6, \+9, \+12, \+15, and so on), so after 48 come 66, 87 and 111 (decided 12/04/2026). There's no cap, because the rising cost limits how much Grace builds up.

### **Rules**

> * **Automatic.** A missed period uses one Grace automatically. There is nothing to buy or equip.  
> * **A covered period is paused, not counted.** It keeps the streak alive, but it doesn't add to the streak count or to progress toward the next Grace. Progress isn't reset either.  
> * **Using Grace lowers the bar.** After a Grace is used, the requirement for the next one drops to match the Grace now held. If the progress already made meets the lower requirement, a Grace is earned straight away.  
> * **Extra progress carries over.** When a Grace is earned, marks beyond the requirement count toward the next one.  
> * **Each streak has its own Grace.** Grace earned on one streak can't be used on another.

### **Worked Example (daily streak)**

> * Days 1 to 3: 3 marks. First Grace (holding 1). The next one needs 6\.  
> * Days 4 to 9: 6 more marks. Second Grace (holding 2). The next one needs 12\.  
> * Days 10 to 16: 7 marks toward 12\. The streak count is 16\.  
> * Day 17: missed. A Grace is used (holding 1), so the next one needs only 6\. The 7 marks already made meet that, so a Grace is earned straight away (holding 2 again) and the 1 extra mark carries over toward the next 12\. The streak count stays at 16\.  
> * Day 18: marked. The streak count is 17, and the player is 2 of 12 toward the next Grace.

Note: because a Grace can be re-earned straight away, a player who marks 3 days and misses 1, over and over, keeps a daily streak going. Their count grows by 3 every 4 days. This is intended: the system forgives an imperfect but steady routine, and the count only shows the days actually marked.

## **Breaking**

> * A missed period with no Grace held ends the streak. The count and the progress toward Grace go back to 0\.  
> * The longest streak is kept as a personal best. From Round 12, changing or deleting a log that was added to an earlier day takes back the personal best it raised, and any streak achievement it no longer supports (B-100, decided 12/29/2026).  
> * The broken message is gentle, and nothing else is lost: no XP, levels or items.

## **Weekly Streaks**

> * Weekly streaks use the same rules, counted in weeks. A week runs Monday to Sunday by game date, in the player's time zone.  
> * Example: "3 active days a week" earns a mark for each week with 3 or more active days, so the first Grace takes 3 weeks.  
> * A day counts once, however much is logged on it.  
> * Forged Weekly\! (decided 12/24/2026): a week with 3 or more active days earns a mark. Any physical activity counts, and a day is active once its physical logs add up to at least 5 minutes, or once one activity without minutes reaches its smallest version, such as 10 push-ups (B-089, built 12/30/2026). Until R12.1 it counted 3 gym sessions of 30 minutes. Days filled in later count.  
> * A week is judged once Sunday's late-night window closes, at 3:00 AM on Monday. Until then the streak shows the week so far, for example "2 of 3 this week".  
> * It stays hidden until the player's first week with 3 active days has been judged, and counts from that week, so nobody sees a streak they never started. Weeks from before the streak goes live count too.  
> * Its messages, until final text is written: active "Forged Weekly\! {count} weeks of 3 active days." Broken "Your Forged Weekly streak ended at {count} weeks. This week is a fresh start."

## **Filled-In Days**

> * Streaks are worked out on the server from the day-by-day record.  
> * A day filled in later, by finishing yesterday's logout or through Missed Day Entry (\[PRODUCT\]LOGOUT\_RITUAL), counts as if it had been logged on time. Any Grace spent on that day is given back, and a streak that it broke is restored. From Round 9, news that yesterday broke a streak or used a Grace waits until the player has answered the question about finishing yesterday (decided 12/27/2026). Older days are still judged, and on a Monday Forged Weekly\! shows the week that's ending until then. Known limit: streak news is sent once, so closing the app while the question is up loses the message about earlier days, never the streak itself (as built in R9). From Round 12, any of the 3 days before today can be filled in from the log form, and the morning question is asked only when nothing was logged yesterday (\[PRODUCT\]LOGOUT\_RITUAL, B-100, decided 12/29/2026).  
> * When streaks first go live, each character's streak is worked out from every game day since the character was created, so days logged before then count (decided 12/04/2026).

## **Display**

> * The streak shows its count with a small Grace icon and the number held. There is no explanation unless the player opens the streak.  
> * Opening the streak shows the count, the personal best, Grace held, progress toward the next Grace ("7 of 12") and one line about Ilyra's Grace.  
> * At login: the player's current streaks are front and center when they open the app, and the display grows more epic as a streak grows. Opening the app earns nothing by itself: streaks still count logged activities (decided 12/22/2026). At the first login of the day, the streaks show first and the sleep check-in follows (\[PROGRESSION\]SLEEP\_SYSTEM, decided 12/24/2026). Its look comes with the restyle (Round 11), and its sound and music in Round 12 (decided 12/28/2026).  
> * The login shows a fire that grows when the main streak reaches 3, 7, 30 and 100 days. After a streak ends, the next one starts with the small flame again (decided 12/28/2026). With no main streak running, it shows an unlit brazier that invites the player to light it with a log (decided 12/28/2026). From Round 12, the opening song starts when the player taps Begin the day. From Round 13, a tap opens heavy guild doors onto the fire instead, with a door sound and the song, and the fire stands in a painted valley, by day or by night (B-091 and B-095, decided 12/30/2026).  
> * The fire stands alone outside the hall and shows only the streak. The attribute orbs, which come in Round 13, are inside the hall and show at the end of the day (\[PROGRESSION\]ATTRIBUTES, How Attributes Are Shown, B-098, decided 12/29/2026).

## **Streak at Risk**

Proposed: when the day isn't marked yet, the logout prompt near bedtime doubles as the streak-at-risk reminder. This needs notifications, which come with the mobile app (decided 12/27/2026).

## **Replaces Resolve**

Ilyra's Grace replaces Resolve and currency-bought streak protection (decided 11/30/2026). Grace is earned through streaks and never bought.

## **Data Needed**

> * Streak (catalog): code, name, condition, period (DAY or WEEK), target, active message, broken message.  
> * UserStreak: user, streak, current count, longest count, Grace held, progress toward the next Grace, last period judged.  
> * StreakPeriod (history): user, streak, period date, result (MARKED, GRACE or MISSED). The server uses it to recalculate after a filled-in day.  
> * Remove resolve, and the single currentStreak and longestStreak fields on User, which UserStreak replaces.

## **Open Decisions**

> * Which named streaks ship in the MVP: decided 12/24/2026. Well Rested\! and Forged Weekly\!, both in Round 6\.  
> * Forged Weekly\! becomes a fitness streak (B-089): decided 12/27/2026 that any physical activity will count toward it, not only Gym. That's everything in Fitness, plus physical hobbies such as tennis, climbing and paddling. A day counts once it has at least 5 minutes of physical activity in all (decided 12/28/2026). Built 12/30/2026 (R12.1). As built: amounts of one activity without minutes add up over the day, so 5 push-ups twice make an active day, but different ones don't add up together or with minutes. A player who never had the streak gets it from past weeks by the new rule. A late log can still turn an already judged week into one that counts, when it brings the week to 3 active days. Activities without minutes count from their smallest version: 10 push-ups, 5 pull-ups, 15 squats or one camping trip (decided 12/28/2026). The goal stays 3 days a week, weeks already judged aren't judged again, and the current streak carries on. The Gym activity is renamed Weight training (decided 12/28/2026). The physical hobbies are every Sports activity, plus camping, gardening and paddling (decided 12/30/2026). A player's own activity counts when the one it copies does. One with standard amounts counts when its skill is physical: any Fitness or Sports skill, plus Camping, Gardening and Paddling (B-088, decided 12/30/2026).  
> * Streak-at-risk timing.

## **Change Log**

> * 11/30/2026: v0.1 created. Streaks have a condition, a period (day or week), a target and two messages. Ilyra's Grace is earned from marks in a row (3, 6, 12, 21 and so on, depending on how many are held), used automatically, and re-earned straight away when progress already meets the lower requirement. Breaking keeps the personal best and costs nothing else. Grace replaces Resolve.  
> * 12/04/2026: v0.2. Main streak condition decided: any logged activity in the game day. Grace costs keep adding 3 per step after 48 (66, 87, 111). When streaks go live, each character's streak is worked out from its whole history.  
> * 12/07/2026: v0.3. Days run from midnight to midnight, with a late-night window to 3:00 AM (\[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES), so a day is judged once that window closes. A calendar date skipped by a time zone change is passed over.  
> * 12/24/2026: v0.4. Current streaks are featured at login. There's no separate login streak (decided 12/22/2026).  
> * 12/24/2026: v0.5. At the first login of the day, streaks show before the sleep check-in. A day with no check-in is a miss for the Well Rested\! streak (decided 12/24/2026).  
> * 12/24/2026: v0.6. The MVP has two named streaks: Well Rested\!, counted from the first check-in, and Forged Weekly\!, 3 gym sessions a week, which appears after the first week with 3 (decided 12/24/2026).  
> * 12/27/2026: v0.7. The streak-at-risk warning waits for the mobile app (decided 12/27/2026).  
> * 12/27/2026: v0.8. News of a broken streak or a used Grace waits until the question about finishing yesterday is answered (decided 12/27/2026).  
> * 12/27/2026: v0.9. Any physical activity will count toward Forged Weekly\!, once B-089 is built (decided 12/27/2026).  
> * 12/28/2026: v0.10. Details from the R9 build: what waits for the question about finishing yesterday.  
> * 12/28/2026: v0.11. The fitness streak needs at least 5 minutes a day, and comes in Round 12 (B-089, decided 12/28/2026).  
> * 12/28/2026: v0.12. What counts for the fitness streak when an activity has no minutes. The login's sound and music move to Round 12 (decided 12/28/2026).  
> * 12/28/2026: v0.13. The login fire grows at 3, 7, 30 and 100 days (decided 12/28/2026).  
> * 12/28/2026: v0.14. With no streak running, the login shows an unlit brazier (decided 12/28/2026).  
> * 12/28/2026: v0.15. The rest of the fitness streak: 3 days a week, past weeks aren't judged again, and Gym becomes Weight training (B-089, decided 12/28/2026).  
> * 12/28/2026: v0.16. From Round 12, guild doors open onto the login fire (decided 12/28/2026).  
> * 12/28/2026: v0.17. In a later round, a stone circle surrounds the fire, which still shows only the streak by its size (B-098, decided 12/28/2026).  
> * 12/29/2026: v0.18. The fire stands alone at login, and the attribute orbs move into the guild hall (B-098, decided 12/29/2026). From Round 12, earlier days are filled in from the log form (B-100).  
> * 12/29/2026: v0.19. Changing or deleting a log added to an earlier day can lower the personal best again (B-100, decided 12/29/2026). The Gym activity is now called Weight training in the catalog (B-089).  
> * 12/30/2026: v0.20. The physical hobbies for the fitness streak are every Sports activity, plus camping, gardening and paddling (B-089, decided 12/30/2026).  
> * 12/30/2026: v0.21. Forged Weekly\! now describes active days, as built in R12.1 (B-089).  
> * 12/30/2026: v0.22. Which of a player's own activities count toward Forged Weekly\! (B-088, decided 12/30/2026).  
> * 12/30/2026: v0.23. The opening song starts in Round 12, and the guild doors and painted valley come in Round 13 (B-091 and B-095, decided 12/30/2026).