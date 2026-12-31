// The app's drawings as data: plain strokes on a 24 by 24 grid, from the art pack in round-11-art/icons
// where it has them. GameIcon (icons.tsx) draws them.

export type Drawing = {
  paths: readonly string[];
  /** Center and radius of each circle. */
  circles?: readonly (readonly [number, number, number])[];
};

/** Each activity's own icon, and each specialization's (lib/activityArt.ts picks one). */
const ACTIVITY_DRAWINGS = {
  boxing: { paths: ["M7 14V8a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3a4 4 0 0 1-2 3.5V20H8v-4l-3-2a2 2 0 0 1 0-3.5C6 10 7 10.5 8 11.5l3 1.5M8 17.5h9"] },
  cooking: { paths: ["M4 10h16v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3ZM2 10h20M9 6.5c-1-1 1-2 0-3.5M13 6.5c-1-1 1-2 0-3.5M17 6.5c-1-1 1-2 0-3.5"] },
  guitar: { paths: ["M13 11 20 4M18.5 2.5l3 3M12.5 9.5c-2-1-3.5.5-4.5 1.5-1 1-3.5.5-5 3s0 5 1.5 6 4 1.5 6 0 1.5-4 2.5-5 3-2.5 1-5.5Z"], circles: [[8.5, 15.5, 1.6]] },
  gym: { paths: ["M7.5 5v14M4 8v8M16.5 5v14M20 8v8M7.5 12h9M2 11v2M22 11v2"] },
  meditation: { paths: ["M6.5 14a3.5 3.5 0 0 1 .5-7 5 5 0 0 1 9.5 0 3.5 3.5 0 0 1 1 7Z", "M8 17.5h7a1.8 1.8 0 1 1-1.5 2.8M5 17.5h.5"] },
  running: { paths: ["M3 13c3 0 5-1 6-4l3 1c1 3 4 4 7 4.5 1.5.3 2 1.5 2 3.5H4c-1.5 0-1.5-3-1-5ZM3 21h18", "M9 9C7 8.5 4.5 7 3.5 3.5 7 3.5 10 5 11.5 7M12 13l1.5-1M14.5 14.3l1.2-1.2"] },
  sleep: { paths: ["M19.5 14.5A8.5 8.5 0 0 1 9.5 4.5a8.5 8.5 0 1 0 10 10Z", "M15 4h4l-4 4.5h4"] },
  water: { paths: ["M5 4h14l-2 16.5H7ZM6 11c2-1.5 4 1.5 6 0s4 1.5 6 0"] },
  "art-crafts": { paths: ["M12 3a9 9 0 1 0 0 18c1.7 0 2.2-1.2 1.6-2.5-.7-1.7.3-3 2-3H18a3 3 0 0 0 3-3C21 6.5 17 3 12 3Z"], circles: [[8, 9, 1], [13, 7.3, 1], [7, 14, 1], [17, 10, 1]] },
  cardio: { paths: ["M3 13c3 0 5-1 6-4l3 1c1 3 4 4 7 4.5 1.5.3 2 1.5 2 3.5H4c-1.5 0-1.5-3-1-5ZM3 21h18", "M9 9C7 8.5 4.5 7 3.5 3.5 7 3.5 10 5 11.5 7M12 13l1.5-1M14.5 14.3l1.2-1.2"] },
  "career-growth": { paths: ["M3 21v-4h5v-4h5V9h5V5M3 21h18V5h-3M4 11l5-5M9.5 9.5V5.5h-4"] },
  communication: { paths: ["M3.5 4h12v8.5H9L5.5 16v-3.5h-2ZM18.5 8.5h2V17h-2v3L15 17h-4"] },
  games: { paths: ["m12 2.5 8.5 5v9l-8.5 5-8.5-5v-9ZM3.5 7.5l8.5 5 8.5-5M12 12.5v9"] },
  hydration: { paths: ["M5 4h14l-2 16.5H7ZM6 11c2-1.5 4 1.5 6 0s4 1.5 6 0"] },
  languages: { paths: ["M3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18"], circles: [[12, 12, 9]] },
  leadership: { paths: ["M5 2.5v19M5 4h13.5l-3 4.5 3 4.5H5"] },
  mindfulness: { paths: ["M6.5 14a3.5 3.5 0 0 1 .5-7 5 5 0 0 1 9.5 0 3.5 3.5 0 0 1 1 7Z", "M8 17.5h7a1.8 1.8 0 1 1-1.5 2.8M5 17.5h.5"] },
  "mobility-flexibility": { paths: ["M3 20h18M5 20l5-6 1-5-5-1.5M11 9l5 1.5 4-3M10 14l5 1 2 5"], circles: [[15.5, 4.5, 2]] },
  music: { paths: ["M13 11 20 4M18.5 2.5l3 3M12.5 9.5c-2-1-3.5.5-4.5 1.5-1 1-3.5.5-5 3s0 5 1.5 6 4 1.5 6 0 1.5-4 2.5-5 3-2.5 1-5.5Z"], circles: [[8.5, 15.5, 1.6]] },
  nutrition: { paths: ["M12 8c-2-1.8-7.5-1.5-7.5 4.5 0 4.5 3 8.5 5.5 8.5.9 0 1.2-.5 2-.5s1.1.5 2 .5c2.5 0 5.5-4 5.5-8.5C19.5 6.5 14 6.2 12 8ZM12 8c0-2 .5-4 3-5.5"] },
  "outdoor-training": { paths: ["M2.5 20 9.5 7l4 7 2.5-4 5.5 10ZM9.5 7V2.5l4 1.5-4 1.5M7.3 11l2.2 1.5L11.5 11"] },
  outdoors: { paths: ["M12 5 3 20h18ZM12 5l-1.5-2.5M12 5l1.5-2.5M12 12l-3.5 8h7Z"] },
  productivity: { paths: ["M5 3h14v18H5ZM8 8l1.2 1.2L11.5 7M8 13.5l1.2 1.2 2.3-2.2M14 8.5h2M14 14h2M8 18h8"] },
  reading: { paths: ["M12 6c-2-1.7-5-2-9-2v14c4 0 7 .3 9 2 2-1.7 5-2 9-2V4c-4 0-7 .3-9 2ZM12 6v14"] },
  "rest-recovery": { paths: ["M19.5 14.5A8.5 8.5 0 0 1 9.5 4.5a8.5 8.5 0 1 0 10 10Z", "M15 4h4l-4 4.5h4"] },
  sports: { paths: ["M7 3.5h10V9a5 5 0 0 1-10 0ZM7 5H3.5c0 3.5 1.5 5 4 5.5M17 5h3.5c0 3.5-1.5 5-4 5.5M12 14v4M8 21h8l-1-3H9Z"] },
  stem: { paths: ["M9.5 3h5M10.5 3v6.5L5 18.5A1.7 1.7 0 0 0 6.5 21h11a1.7 1.7 0 0 0 1.5-2.5L13.5 9.5V3M7.5 15h9M10.5 18h.1M13.5 17.5h.1"] },
  "strength-training": { paths: ["M7.5 5v14M4 8v8M16.5 5v14M20 8v8M7.5 12h9M2 11v2M22 11v2"] },
  "study-research": { paths: ["m15.8 15.8 5.2 5.2M7.5 9h6M7.5 12h4"], circles: [[10.5, 10.5, 7]] },
  "technical-craft": { paths: ["M14.5 6.5a4.5 4.5 0 0 1 5.5-3l-2.7 2.7.6 2 2 .6L22 6.5a4.5 4.5 0 0 1-5.8 5.3L8 20a2.5 2.5 0 0 1-3.7-3.7l8.2-8.2M3 4l3-1 5 5-2.5 2.5-5-5Z"] },
  writing: { paths: ["M4 20.5 14.5 9M6.8 17.4C5.5 9.5 11 3.8 20.5 3c.2 8.5-4.7 14.8-13.7 14.4ZM11 21h9"] },
} satisfies Record<string, Drawing>;

/** The six attributes. */
const ATTRIBUTE_DRAWINGS = {
  charisma: { paths: ["M4 4h16v12h-8l-5 4.5V16H4Z", "m12 6.5 1 2.3 2.5.2-1.9 1.6.6 2.4-2.2-1.3L9.8 13l.6-2.4L8.5 9l2.5-.2Z"] },
  dexterity: { paths: ["M7 21v-4l-3-5c-.8-1.5 1-2.6 2-1.3L8 13V5.2c0-1.8 2.5-1.8 2.5 0V11 3.8c0-1.8 2.6-1.8 2.6 0V11 5c0-1.7 2.5-1.7 2.5 0v6.5-4c0-1.6 2.4-1.6 2.4 0V15c0 2-1 3.5-1.5 4.5V21Z"] },
  endurance: { paths: ["M12 20.5C6 16.5 3 13 3 9a4.7 4.7 0 0 1 9-2 4.7 4.7 0 0 1 9 2c0 4-3 7.5-9 11.5Z", "M3.5 11.5H8l1.5-3 3 6 1.5-3h6.5"] },
  focus: { paths: ["M2.5 12C5 7.5 8.5 5.5 12 5.5s7 2 9.5 6.5c-2.5 4.5-6 6.5-9.5 6.5S5 16.5 2.5 12Z", "M12 2v1M5.5 3.8l.7 1M18.5 3.8l-.7 1"], circles: [[12, 12, 3]] },
  knowledge: { paths: ["M12 6c-2-1.7-5-2-9-2v14c4 0 7 .3 9 2 2-1.7 5-2 9-2V4c-4 0-7 .3-9 2ZM12 6v14"] },
  strength: { paths: ["M4 18.5C3.5 13 5 8.5 6.5 5L9 3l3.5 1v3.5L10 8l-.5 4.5C12 10 16 10 18.5 12c2.5 2 2.5 5.5 1 8-4 1.5-12 1.5-15.5-1.5Z", "M14.5 13.5c-1.5 0-3 .8-3.5 2.5"] },
} satisfies Record<string, Drawing>;

/** The app's own icons. Most aren't in the art pack, and are drawn in its style. */
const INTERFACE_DRAWINGS = {
  back: { paths: ["M19 12H5M11 6l-6 6 6 6"] },
  candle: { paths: ["M8.5 11h7v10h-7ZM6 21h12M12 11V8.6", "M12 2.5c1.8 2 2.2 3 2.2 3.9a2.2 2.2 0 0 1-4.4 0c0-.9.4-1.9 2.2-3.9Z"] },
  check: { paths: ["m5 12.5 4.5 4.5L19 7.5"] },
  close: { paths: ["M6 6l12 12M18 6 6 18"] },
  compass: { paths: ["m15.5 8.5-2 5-5 2 2-5Z"], circles: [[12, 12, 9]] },
  crown: { paths: ["M3 18 4 7l5 4.5L12 5l3 6.5L20 7l1 11ZM3.5 21h17"] },
  flame: { paths: ["M12 2.5c1.5 4 6.5 6.5 6.5 12A6.5 6.5 0 0 1 12 21a6.5 6.5 0 0 1-6.5-6.5c0-2.5 1.5-4 2.5-5.5.5 2 1.5 2.5 2 2.5.5-3.5.5-6 2-9Z"] },
  hammer: { paths: ["M5 4h11l3 3.5-3 3.5H5ZM9.5 11h3v10h-3Z"] },
  hourglass: { paths: ["M6 3h12M6 21h12M10 18h4", "M7.5 3v3.5c0 2.5 4.5 4 4.5 5.5s-4.5 3-4.5 5.5V21M16.5 3v3.5c0 2.5-4.5 4-4.5 5.5s4.5 3 4.5 5.5V21"] },
  leaf: { paths: ["M19.5 4C10.5 4 5 8.5 5 14.5c0 2 .8 3.5.8 3.5s1.7.5 3.2.5c6 0 10.5-5.5 10.5-14.5Z", "M14.5 9C10.5 12 7 16 4 21"] },
  medal: { paths: ["M8.5 10.7 5.5 3h4L12 9M15.5 10.7l3-7.7h-4L12 9"], circles: [[12, 15.5, 5.5], [12, 15.5, 1.8]] },
  moon: { paths: ["M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"] },
  note: { paths: ["M9 17.5V5l11-2v12.5M9 8.5l11-2"], circles: [[6.5, 17.5, 2.5], [17.5, 15.5, 2.5]] },
  scales: { paths: ["M12 3v18M7.5 21h9M4.5 6h15", "M4.5 6 2 13.5a2.8 2.8 0 0 0 5 0ZM19.5 6 17 13.5a2.8 2.8 0 0 0 5 0Z"] },
  scroll: { paths: ["M6 16V5.5A2.5 2.5 0 0 1 8.5 3H19a2.5 2.5 0 0 0-2.5 2.5V18.5A2.5 2.5 0 0 1 14 21", "M19 3a2.5 2.5 0 0 1 2.5 2.5V7.5h-5", "M14 21H5a2.5 2.5 0 0 1-2.5-2.5V16h9v2.5A2.5 2.5 0 0 0 14 21Z", "M9.5 7.5h3.5M9.5 11.5h3.5"] },
  search: { paths: ["m15.3 15.3 5.2 5.2"], circles: [[10.5, 10.5, 6.5]] },
  sparkle: { paths: ["M12 3c.8 5.5 3 8 8.5 9-5.5 1-7.7 3.5-8.5 9-.8-5.5-3-8-8.5-9 5.5-1 7.7-3.5 8.5-9Z"] },
  sprout: { paths: ["M12 21v-10M8 21h8", "M12 14c0-4-3-6.5-8-6.5 0 4.5 3 6.5 8 6.5ZM12 11c0-4 3-6.5 8-6.5 0 4.5-3 6.5-8 6.5Z"] },
  star: { paths: ["m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2l-5.6 3.1L7.6 14 3 9.6l6.3-.8Z"] },
  sunrise: { paths: ["M3 17.5h18M6.5 21h11M6.5 17.5a5.5 5.5 0 0 1 11 0", "M12 4.5v4M4.3 9.3l2.7 2.5M19.7 9.3 17 11.8"] },
  swords: { paths: ["M3.5 3.5l17 17M20.5 3.5l-17 17M12.8 18.2l5.4-5.4M11.2 18.2l-5.4-5.4"] },
  target: { paths: [], circles: [[12, 12, 9], [12, 12, 5], [12, 12, 1.2]] },
  trophy: { paths: ["M7 3.5h10V9a5 5 0 0 1-10 0ZM7 5H3.5c0 3.5 1.5 5 4 5.5M17 5h3.5c0 3.5-1.5 5-4 5.5M12 14v4M8 21h8l-1-3H9Z"] },
} satisfies Record<string, Drawing>;

export type GameIconName = keyof typeof ACTIVITY_DRAWINGS | keyof typeof ATTRIBUTE_DRAWINGS | keyof typeof INTERFACE_DRAWINGS;

export const DRAWINGS: Record<GameIconName, Drawing> = { ...ACTIVITY_DRAWINGS, ...ATTRIBUTE_DRAWINGS, ...INTERFACE_DRAWINGS };
