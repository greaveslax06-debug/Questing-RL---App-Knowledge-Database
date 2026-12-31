// Which icon and color an activity gets (docs/IMPLEMENTATION_SPEC.md, R11.2). Its own icon if it has one,
// or its specialization's, in the color of the attribute it trains. The catalog knows nothing about
// icons, so a renamed or new specialization needs its icon here, or a test fails.

/** What an activity's icon is picked from. */
export type ActivityArt = {
  /** The activity it copies, for one the player created. */
  activityGroup: string;
  specialization: string;
  /** The attribute it trains, such as "STR". "VIT" is on hold, and shows in grey. */
  attribute: string;
};

/** Only what the icon needs, for the server to send along. A copy shows the icon of what it copies. */
export function artOf({
  activityGroup,
  likeGroup,
  specialization,
  attribute,
}: ActivityArt & { likeGroup: string | null }): ActivityArt {
  return { activityGroup: likeGroup ?? activityGroup, specialization, attribute };
}

/** The activities with an icon of their own, by activity group. */
const OWN_ICONS = {
  EDU_READLEARN: "reading",
  FIT_BOXING: "boxing",
  FIT_GYM: "gym",
  FIT_RUN: "running",
  HLT_HOMECOOK: "cooking",
  HLT_MEDITATE: "meditation",
  HLT_SLEEP: "sleep",
  HLT_WATER: "water",
  HOB_COOK: "cooking",
  HOB_GUITAR: "guitar",
} as const;

const SPECIALIZATION_ICONS = {
  "Art & Crafts": "art-crafts",
  Cardio: "cardio",
  "Career Growth": "career-growth",
  Communication: "communication",
  Games: "games",
  Hydration: "hydration",
  Languages: "languages",
  Leadership: "leadership",
  Mindfulness: "mindfulness",
  "Mobility & Flexibility": "mobility-flexibility",
  Music: "music",
  Nutrition: "nutrition",
  "Outdoor Training": "outdoor-training",
  Outdoors: "outdoors",
  Productivity: "productivity",
  Reading: "reading",
  "Rest & Recovery": "rest-recovery",
  Sports: "sports",
  STEM: "stem",
  "Strength Training": "strength-training",
  "Study & Research": "study-research",
  "Technical Craft": "technical-craft",
  Writing: "writing",
} as const;

export type ActivityIconName =
  | (typeof OWN_ICONS)[keyof typeof OWN_ICONS]
  | (typeof SPECIALIZATION_ICONS)[keyof typeof SPECIALIZATION_ICONS];

/** The activity's icon, or null for a specialization that has none yet. */
export function activityIconName({ activityGroup, specialization }: Omit<ActivityArt, "attribute">): ActivityIconName | null {
  const own: Partial<Record<string, ActivityIconName>> = OWN_ICONS;
  const shared: Partial<Record<string, ActivityIconName>> = SPECIALIZATION_ICONS;
  return own[activityGroup] ?? shared[specialization] ?? null;
}

/** Each attribute's color in the theme, which is also the name of its icon. */
const ATTRIBUTE_TONES = {
  STR: "strength",
  END: "endurance",
  DEX: "dexterity",
  KNO: "knowledge",
  FOC: "focus",
  CHA: "charisma",
} as const;

export type AttributeTone = (typeof ATTRIBUTE_TONES)[keyof typeof ATTRIBUTE_TONES];

/** Null for Vitality, which is on hold. */
export function attributeTone(attribute: string): AttributeTone | null {
  const tones: Partial<Record<string, AttributeTone>> = ATTRIBUTE_TONES;
  return tones[attribute] ?? null;
}
