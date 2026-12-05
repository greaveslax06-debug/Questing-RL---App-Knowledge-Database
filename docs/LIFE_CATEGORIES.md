<!-- COPY of a Google Doc. Do not edit here; edit in Drive and re-export. Source: https://docs.google.com/document/d/1AC7Nae9V7kfda9tO11huJlTXp0wDXNgZJacl13mJzYo/edit | Exported 2026-12-05 -->

# **Life Categories**

**Version:** 1.2  
**Status:** Approved for MVP  
**Last Updated:** 12/04/2026  
**Owner:** Travis

## **Purpose**

This is the single source of truth for Questing RL's life categories. Other documents (requirements, feature specs, skill progression, roadmap, schema) should use this exact list and link here instead of keeping their own versions.

## **MVP Categories**

| Category | In One Line | Mentor |
| :---- | :---- | :---- |
| Fitness | Training the body. | Ranger Vale |
| Health | Maintaining the body and mind. | Keeper Elowen |
| Career | Professional output and growth. | Quartermaster Thorne |
| Education | Learning and earning credentials. | Master Arcanist Sol |
| Hobbies | Pursuits done for enjoyment and mastery. | Bard Wren |

Loremancer Kren (Behavioral Science) works across all categories and explains why the systems work, rather than owning a category.

## **Core Rules**

> * Every quest belongs to exactly one category.  
> * Every skill belongs to exactly one category.  
> * In the MVP, categories are fixed. Players cannot add, rename, hide or reassign them. Post-MVP customization is described in \[PRODUCT\]PLAYER\_CUSTOMIZATION (POST-MVP).  
> * The database category list (SkillCategory in schema.prisma) must match this document exactly.

## **Boundary Rules**

Use these tie-breakers when an activity could fit more than one category.

> * **Fitness vs. Health:** If the goal is training the body (you're sweating), it's Fitness. If the goal is maintaining or recovering (sleep, food, water, calm), it's Health.  
> * **Fitness vs. Hobbies:** If the goal is getting fitter, it's Fitness. If the goal is getting better at the activity itself (tennis, pickleball, climbing as a sport), it's Hobbies.  
> * **Career vs. Education:** Doing the work and growing on the job is Career. Learning, courses, studying and certifications are Education, even when the certification is for work.  
> * **Education vs. Hobbies:** Academic or professional writing is Education. Creative writing is Hobbies. The same pattern applies to other activities that could be either.

## **Category Details**

### **Fitness**

**Purpose:** Build strength, endurance and mobility through physical training.  
**Belongs here:** strength training, cardio, running, stretching and mobility work, structured workouts, active outdoor exercise like hiking.  
**Doesn't belong here:** sleep, nutrition and hydration (Health); sports played mainly to improve at the sport (Hobbies).  
**Starter skills:** Strength, Endurance, Mobility  
**Example quests:**

> * Standard: Walk for 15 minutes  
> * Elite: Complete 3 gym workouts this week  
> * Milestone (later phase): Run a 5K

**Mentor:** Ranger Vale (Fitness and Outdoor Activity)

### **Health**

**Purpose:** Maintain the body and mind so everything else is sustainable.  
**Belongs here:** sleep, nutrition, hydration, meditation and mindfulness, stress management, recovery.  
**Doesn't belong here:** exercise and training (Fitness).  
**Starter skills:** Sleep, Nutrition, Hydration, Mindfulness  
**Example quests:**

> * Standard: Drink 3 liters of water  
> * Elite: Meditate on 5 days this week  
> * Milestone (later phase): Get 7+ hours of sleep on 30 nights

**Related buffs:** Well Rested, Hydrated, Focused Mind  
**Mentor:** Keeper Elowen (Mindfulness and Reflection)

### **Career**

**Purpose:** Do meaningful work and grow professionally.  
**Belongs here:** work projects, leadership, communication, networking, job searching, resume and portfolio updates.  
**Doesn't belong here:** courses, studying and certifications (Education).  
**Starter skills:** Leadership, Communication, Project Management, Programming  
**Example quests:**

> * Standard: Spend 30 focused minutes on your top work priority  
> * Elite: Update your resume  
> * Milestone (later phase): Complete a major work project

**Mentor:** Quartermaster Thorne (Productivity and Planning)

### **Education**

**Purpose:** Learn new things and earn credentials.  
**Belongs here:** schoolwork, studying, reading to learn, online courses, professional certifications, research.  
**Doesn't belong here:** reading purely for fun (Hobbies); applying skills on the job (Career).  
**Starter skills:** Reading, Writing, Mathematics, Research  
**Example quests:**

> * Standard: Study for 20 minutes  
> * Elite: Finish a chapter assignment  
> * Milestone (later phase): Earn a certification

**Mentor:** Master Arcanist Sol (Knowledge and Learning)

### **Hobbies**

**Purpose:** Pursue things you love and get better at them.  
**Belongs here:** fishing, music, art, photography, creative writing, recreational sports, gaming-related learning.  
**Doesn't belong here:** training done mainly for fitness (Fitness).  
**Starter skills:** Fishing, Guitar, Photography, Tennis  
**Example quests:**

> * Standard: Practice guitar for 15 minutes  
> * Elite: Go on a fishing trip  
> * Milestone (later phase): Learn to play a full song from start to finish

**Mentor:** Bard Wren (Play and Craft), decided 12/04/2026

## **Mentor Voices**

Each mentor's flavor lines follow these voices. The lines are on the MentorLines tab of \[DATA\_SCHEMAS\]ACTIVITY\_CATALOG, 10 per mentor. A line has to fit any activity in its category, because the card shows the objective separately (decided 12/04/2026).

> * **Ranger Vale:** a weathered ranger who has walked every trail. Short, practical sentences that value steady effort over heroics. Calls the player "adventurer".  
> * **Keeper Elowen:** the calm keeper of a hillside sanctuary. Gentle and unhurried, never scolds, and treats care as part of strength. Calls the player "traveler".  
> * **Quartermaster Thorne:** keeps the guild's stores and schedules. Dry and a little gruff, likes lists and finished work, and respects honest effort. No nickname for the player.  
> * **Master Arcanist Sol:** an old scholar of the tower library. Curious, warm and a little theatrical, treats learning as magic and mistakes as part of study. Calls the player "apprentice".  
> * **Bard Wren:** a wandering bard who has tried a little of everything, from lute and sketchbook to fishing rod and racket. Light and playful, puts no pressure on being good, and reminds the player that hobbies are done for joy. Calls the player "friend".

## **Removed Categories**

> * **Hygiene** (removed 11/22/2026). Morning routine, personal care and room cleaning are not covered in the MVP. Revisit after launch.

## **Future Categories (Post-MVP)**

> * **Relationships:** time with family and friends, reaching out, community. Supports relatedness, one of the three core needs in Self-Determination Theory (see \[RESEARCH\]LINKS\_AND\_JUSTIFICATION). The schema already has a SOCIAL buff domain.  
> * **Finance:** budgeting, saving, paying down debt, learning about money.  
> * **Custom categories:** players create their own. See \[PRODUCT\]PLAYER\_CUSTOMIZATION (POST-MVP).

## **Change Log**

> * 11/22/2026: v1.0 created. Five MVP categories confirmed. Hygiene removed. Certifications placed in Education. Relationships and Finance listed as future categories.  
> * 11/29/2026: v1.1. Example quests relabeled Standard and Elite. Milestone quests are a later phase (see \[PROGRESSION\]QUEST\_SYSTEM).  
> * 12/04/2026: v1.2. Hobbies mentor created: Bard Wren (Play and Craft). Added Mentor Voices, one line on each mentor's voice for writing flavor text.