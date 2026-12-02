"use client";

import { useEffect, useMemo, useState } from "react";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/categories";
import { searchSkillsByActivity } from "@/lib/search";
import type { ActivityOption, SkillOption, SkillsByCategory } from "@/lib/types";

// Two ways to find a skill: search by what you do ("rock climbing" finds Climbing), or
// open a category and browse every skill in it. Used at character creation and when
// filling an empty skill slot.

export type SkillCatalog = { skills: SkillsByCategory; activities: ActivityOption[] };

/** Loads the skill and activity catalogs once. */
export function useSkillCatalog(): { catalog: SkillCatalog | null; error: string | null } {
  const [catalog, setCatalog] = useState<SkillCatalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [skillsRes, activitiesRes] = await Promise.all([fetch("/api/skills"), fetch("/api/activities")]);
        if (!skillsRes.ok || !activitiesRes.ok) throw new Error();
        const { skills } = (await skillsRes.json()) as { skills: SkillsByCategory };
        const { activities } = (await activitiesRes.json()) as { activities: ActivityOption[] };
        if (!cancelled) setCatalog({ skills, activities });
      } catch {
        if (!cancelled) setError("The skill list didn't load. Refresh the page to try again.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return { catalog, error };
}

export function SkillChooser(props: {
  catalog: SkillCatalog;
  selected: readonly string[];
  /** Skills that can't be picked here (already in a slot). */
  unavailable?: ReadonlySet<string>;
  /** When the limit is reached, unpicked skills are disabled. */
  max: number;
  onToggle: (skillId: string) => void;
}) {
  const { catalog, selected, unavailable, max, onToggle } = props;
  const [query, setQuery] = useState("");
  const matches = useMemo(() => searchSkillsByActivity(catalog.activities, query), [catalog.activities, query]);
  const full = selected.length >= max;

  const chip = (id: string, name: string) => {
    const isSelected = selected.includes(id);
    const disabled = !isSelected && (full || unavailable?.has(id) === true);
    return (
      <button
        key={id}
        type="button"
        aria-pressed={isSelected}
        disabled={disabled}
        onClick={() => onToggle(id)}
        className={`rounded-full border px-3 py-1 text-sm disabled:opacity-40 ${
          isSelected ? "border-foreground bg-foreground text-background" : "border-current/30 hover:border-current/70"
        }`}
      >
        {isSelected ? "✓ " : ""}
        {name}
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label htmlFor="skill-search" className="text-sm font-semibold">
          Search by what you do
        </label>
        <input
          id="skill-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Try “rock climbing”, “yoga” or “budget”"
          className="rounded-lg border border-current/30 bg-transparent px-3 py-2"
        />
        {query.trim() !== "" && (
          <ul className="flex flex-col gap-2">
            {matches.length === 0 && (
              <li className="text-sm opacity-70">No skills match that yet. Try another word, or browse below.</li>
            )}
            {matches.map((m) => (
              <li key={m.skillId} className="flex items-center justify-between gap-3">
                <span className="text-sm opacity-70">{m.activities.join(", ")}</span>
                {chip(m.skillId, m.skillName)}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold">Or browse every skill</p>
        {CATEGORIES.map((category) => (
          <CategoryList
            key={category}
            label={CATEGORY_LABELS[category]}
            skills={catalog.skills[category]}
            selectedCount={catalog.skills[category].filter((s) => selected.includes(s.id)).length}
            chip={chip}
          />
        ))}
      </div>
    </div>
  );
}

function CategoryList(props: {
  label: string;
  skills: SkillOption[];
  selectedCount: number;
  chip: (id: string, name: string) => React.ReactNode;
}) {
  const groups = useMemo(() => {
    const bySpecialization = new Map<string, SkillOption[]>();
    for (const s of props.skills) {
      bySpecialization.set(s.specialization, [...(bySpecialization.get(s.specialization) ?? []), s]);
    }
    return [...bySpecialization.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [props.skills]);

  return (
    <details className="rounded-lg border border-current/20 bg-surface px-3 py-2">
      <summary className="cursor-pointer font-semibold">
        {props.label}
        <span className="ml-2 text-sm font-normal opacity-60">
          {props.skills.length} skills{props.selectedCount > 0 ? ` · ${props.selectedCount} chosen` : ""}
        </span>
      </summary>
      <div className="flex flex-col gap-2 pt-2">
        {groups.map(([specialization, skills]) => (
          <div key={specialization} className="flex flex-col gap-1">
            {groups.length > 1 && <p className="text-xs uppercase tracking-wide opacity-60">{specialization}</p>}
            <div className="flex flex-wrap gap-2">{skills.map((s) => props.chip(s.id, s.name))}</div>
          </div>
        ))}
      </div>
    </details>
  );
}

/** Names for selected skill ids, in the order chosen. */
export function skillNames(catalog: SkillCatalog, ids: readonly string[]): { id: string; name: string }[] {
  const all = CATEGORIES.flatMap((c) => catalog.skills[c]);
  return ids.map((id) => ({ id, name: all.find((s) => s.id === id)?.name ?? "Unknown skill" }));
}
