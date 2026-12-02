// The five life categories (docs/LIFE_CATEGORIES.md). Browser-safe, no imports.

/** In starter skill slot order: slot 0 is Fitness, slot 4 is Hobbies. */
export const CATEGORIES = ["FITNESS", "HEALTH", "CAREER", "EDUCATION", "HOBBIES"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  FITNESS: "Fitness",
  HEALTH: "Health",
  CAREER: "Career",
  EDUCATION: "Education",
  HOBBIES: "Hobbies",
};
