<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1FJ2BeCDF1CKOftV_rNfZ-6pzpuI7QQyPjRWXhayt89s/edit | Exported 2026-12-01 -->

# **Character Creation**

Version: 0.3  
**Status:** Draft  
Last Updated: 11/30/2026  
**Owner:** Travis  
**Related:** \[PRODUCT\]FEATURE\_SPECIFICATIONS (section 1), \[PROGRESSION\]ATTRIBUTES, \[PROGRESSION\]LEVEL\_UNLOCKS, \[PROGRESSION\]LIFE\_CATEGORIES, \[PRODUCT\]ACTIVITY\_CATALOG, \[PRODUCT\]LOGOUT\_RITUAL, \[PROGRESSION\]SLEEP\_SYSTEM, \[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES

## **Purpose**

Character creation is the player's first few minutes in Questing RL. It collects only what the game needs to start well: a name, an avatar, starter skills, and a few facts that keep training suggestions safe and realistic. It should feel like rolling a new character in an RPG, not like filling in a medical form.

## **Design Rules**

> * **Short.** About 2 to 3 minutes across 7 screens. One topic per screen.  
> * **Every question says why it's asked**, in one line under the question. For example: "Your age helps us pace workouts so you recover well."  
> * **Personal details are optional** where the MVP can work without them. Sex and weight always offer "Prefer not to say".  
> * **Everything can be changed later** in settings.  
> * **Describe, don't judge.** Questions ask what the player does now, never what kind of person they are (Attributes: Describe Actions, Not Personality).

## **Flow**

### **Screen 1: Name your character**

> * Character name (required).  
> * Avatar, chosen from a starter set (required).

### **Screen 2: About you**

> * Birth year (required). Players must be 18 or older. Also used for the age adjustment in \[PROGRESSION\]ATTRIBUTES.  
> * Sex: Female, Male or Prefer not to say (optional). Not used for training load in the MVP; kept for planned hydration and nutrition targets.  
> * Weight in lb or kg (optional). Not used for training load in the MVP; kept for planned hydration and nutrition targets and bodyweight exercise defaults.

### **Screen 3: How active are you now?**

> * Strength training (gym, bodyweight, climbing): rarely or never, 1 to 2 times a week, or 3 or more times a week.  
> * Cardio (walking, running, cycling, swimming, sports): same three choices.  
> * "Do you have an injury or health condition that limits exercise?" Yes, No or Prefer not to say. A Yes shows a short note to check with a professional, and the app doesn't suggest Heavy versions of physical activities until the player turns that off in settings.

The two frequency answers set the starting optimal load for Strength and Endurance (see Personal Adjustments in \[PROGRESSION\]ATTRIBUTES), so a player who already trains isn't told their usual workout is overtraining. Every attribute still starts at level 1\.

### **Screen 4: What are you into?**

> * The player picks 1 to 3 interests. Interests are the catalog's specializations (Strength Training, Music, Reading and so on), shown as chips grouped under the five life categories, so the player sees how the categories are organized.  
> * Each pick gives that specialization a starting interest score, so early quest suggestions lean toward it: \+30 at the specialization and category tiers (see \[PROGRESSION\]ADAPTIVE\_QUESTING\_SYSTEM).  
> * Picks pre-fill the starter skills on the next screen.

### **Screen 5: Choose your starter skills**

> * One skill per life category, five in total (the Level 1 skill slots in \[PROGRESSION\]LEVEL\_UNLOCKS).  
> * Pre-filled from the interests on Screen 4 where possible. Categories without an interest pick get the most common starter skill, which the player can change.  
> * Each category shows its skills, so the player sees what the category covers before choosing.  
> * Swaps made in the first 7 days don't start the 14-day swap timer, so a new player can fix a starter pick that doesn't fit.

### **Screen 6: Your day**

> * Time zone, detected from the device and confirmed by the player (required). Days, streaks and the new-day quest choice use it. A change made later in settings takes effect at the next day change (\[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES).  
> * Sleep schedule: usual bedtime and wake time (required), for example 11:00 PM and 8:00 AM. It's a standing target, not logged each night, and can be changed in settings. It sets when the game day changes (\[TECH\_DOCUMENTATION\]DAYS\_AND\_TIME\_ZONES). After the vertical slice it also drives the logout prompt, automatic logout and the login reminder (\[PROGRESSION\]SLEEP\_SYSTEM).

### **Screen 7: Your character**

> * The character sheet appears for the first time: name, avatar, Level 1, the seven attributes at 1, the five starter skills and the first unlock to look forward to ("Level 2: Status effects").  
> * The first quest offer is dealt for the Standard quest slot (3 cards), weighted toward the interests picked on Screen 4\.

## **What Each Answer Is Used For**

| Field | Required | Used for | Phase |
| :---- | :---- | :---- | :---- |
| Character name, avatar | Yes | Character sheet and identity | MVP |
| Birth year | Yes | Age adjustment to optimal load and the Overtrained threshold | MVP |
| Sex | No | Planned hydration and nutrition targets | Collected in MVP, used later |
| Weight | No | Planned hydration and nutrition targets, bodyweight exercise defaults | Collected in MVP, used later |
| Strength and cardio frequency | Yes | Starting optimal load for Strength and Endurance | MVP |
| Exercise limitation | No | Holds back Heavy physical suggestions and shows a safety note | MVP |
| Interests (1 to 3\) | Yes | Starting interest scores and pre-filled starter skills | MVP |
| Starter skills (5) | Yes | Level 1 skill slots | MVP |
| Time zone | Yes | Day boundaries for streaks, the new-day quest choice and logs | MVP |
| Sleep schedule (bedtime and wake time) | Yes | When the game day changes; later the logout prompt, automatic logout and login reminder | MVP (day change); post-MVP (the rest) |

## **Privacy**

> * Age, sex, weight and the exercise limitation answer are personal health-related data. Store only what is listed above, explain each use on screen, and never show these values to other players.  
> * The player can view, change or delete these answers in settings. Deleting an optional answer turns off what depends on it.

## **Data Needed**

> * User: birthYear, sex (FEMALE, MALE, UNSPECIFIED, nullable), weightKg (nullable, converted from lb when entered in lb), strengthFrequency and cardioFrequency (RARELY, ONE\_TO\_TWO, THREE\_PLUS), exerciseLimitation (YES, NO, UNSPECIFIED), timeZone, bedtime and wakeTime (times of day), avatarId.  
> * InterestScore rows seeded for the 1 to 3 picked specializations.  
> * UserSkill rows for the five starter skills, plus the date each slot was last swapped.

## **Open Decisions**

> * **Minimum age:** decided 11/24/2026. Players must be 18 or older. Screen 2 checks the birth year, and account creation stops with a short message for anyone under 18\.  
> * **Starting interest score:** decided 11/24/2026. \+30 per picked interest.  
> * **Default units:** lb or kg by default, based on the device region?  
> * **Avatar set:** how many starter avatars, and whether avatars change as the character levels.  
> * **Exercise limitation question:** keep it in the MVP, or wait for readiness after the MVP?

## **Change Log**

> * 11/24/2026: v0.1 created. Seven-screen intake: name and avatar, birth year, optional sex and weight, training frequency and exercise limitation, 1 to 3 interests by category, five starter skills, time zone and optional bedtime. Minimum age set to 18\.  
> * 11/29/2026: v0.2. Screen 7 now deals the first quest offer (3 cards) for the single Standard quest slot. The time zone now sets the new-day quest choice, since quests no longer reset daily.  
> * 11/30/2026: v0.3. Screen 6 now asks for a sleep schedule (bedtime and wake time). It's required because it sets when the game day changes. Time zone changes take effect at the next day change.