"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { actionName, amountPicks, byLabel, groupActivities, type ActivityGroup } from "@/lib/activities";
import { CATEGORIES, CATEGORY_LABELS, type Category } from "@/lib/categories";
import {
  DIFFICULTY_LABELS,
  OWN_DIFFICULTIES,
  OWN_NAME_MAX_LENGTH,
  canTrainByStandard,
  ownActivityInput,
  skillsOf,
  type OwnActivityInput,
  type OwnDifficulty,
  type SkillChoice,
} from "@/lib/ownActivities";
import { closeMatches } from "@/lib/search";
import type { ActivitiesResponse, ActivityOption, ApiError, OwnActivityCreated } from "@/lib/types";
import { ActivityName, SearchResult } from "./Logbook";
import { Button, ErrorNotice, Eyebrow, Input, Panel, RadioRow, RowButton, Select } from "./ui";

// Creating an activity the catalog doesn't have (docs/ACTIVITY_CATALOG.md, Your Own Activities). Close
// matches always come first, then what kind of thing it is, then what it's like. The app sends
// only those choices; the server works out the amounts, XP and limits.

/** What the player has chosen so far. */
export type OwnDraft = {
  name: string;
  /** The activity group it's like, or null for nothing in the catalog. */
  like: string | null;
  difficulty: OwnDifficulty;
  /** The skill it trains, or null while there's none chosen. */
  skillId: string | null;
};

/** The catalog's own activities, once each, by name. */
export function catalogGroups(activities: readonly ActivityOption[]): ActivityGroup[] {
  return groupActivities(activities.filter((a) => a.loggable && !a.own)).sort(byLabel);
}

/** Whether its versions are separate actions, so an activity like it gets standard amounts. */
const hasActions = (group: ActivityGroup) => !amountPicks(group.versions[0]);

/** Whether an activity can be like this one. Bedtime routines are separate actions, and only train Sleep. */
export const canBeLike = (group: ActivityGroup) => !hasActions(group) || canTrainByStandard({ name: group.skillName });

/** The draft as the server takes it, or the message to show. */
export function readDraft(draft: OwnDraft): { ok: true; input: OwnActivityInput } | { ok: false; message: string } {
  const { name, like, difficulty, skillId } = draft;
  const parsed = ownActivityInput.safeParse(
    like === null ? { name, skillId: skillId ?? undefined } : { name, like, difficulty, skillId: skillId ?? undefined },
  );
  if (parsed.success) return { ok: true, input: parsed.data };
  return { ok: false, message: like === null && skillId === null ? "Choose a skill." : parsed.error.issues[0].message };
}

type Step = "MATCHES" | "KIND" | "DETAILS";

export function CreateOwnActivity(props: {
  catalog: ActivitiesResponse;
  /** What the player searched for, which starts the name. */
  search: string;
  onBack: () => void;
  /** It was in the catalog after all. */
  onFound: (versions: readonly ActivityOption[]) => void;
  /** It's made: the catalog that has it, and the activity to log. */
  onCreated: (catalog: ActivitiesResponse, versions: readonly ActivityOption[]) => void;
}) {
  const { catalog, onFound } = props;
  const [step, setStep] = useState<Step>("MATCHES");
  const [category, setCategory] = useState<Category | null>(null);
  const [draft, setDraft] = useState<OwnDraft>({
    name: props.search.trim().slice(0, OWN_NAME_MAX_LENGTH),
    like: null,
    difficulty: "SAME",
    skillId: null,
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const nameId = useId();
  const loggable = useMemo(() => catalog.activities.filter((a) => a.loggable), [catalog.activities]);
  const groups = useMemo(() => catalogGroups(catalog.activities), [catalog.activities]);
  const matches = useMemo(() => closeMatches(loggable, draft.name), [loggable, draft.name]);
  const like = groups.find((g) => g.group === draft.like) ?? null;

  // Each step starts at the top, and the button that opened this may be far down the screen.
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    top.current?.scrollIntoView({ block: "start" });
  }, [step, category]);

  function change(next: Partial<OwnDraft>) {
    setDraft((d) => ({ ...d, ...next }));
    setError(null);
  }

  function go(next: Step) {
    setError(null);
    setStep(next);
  }

  function toKinds() {
    // Only the name is checked here; the skill comes later.
    const checked = readDraft({ ...draft, like: null, skillId: "later" });
    if (!checked.ok) return setError(checked.message);
    go("KIND");
  }

  function toDetails(group: ActivityGroup | null) {
    change({ like: group?.group ?? null, skillId: group?.versions[0].skillId ?? null, difficulty: "SAME" });
    go("DETAILS");
  }

  async function create() {
    const read = readDraft(draft);
    if (!read.ok) return setError(read.message);
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/own-activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(read.input),
      });
      const body = (await res.json().catch(() => null)) as OwnActivityCreated | ApiError | null;
      if (res.ok && body && "catalog" in body) {
        const { activityGroup } = body;
        props.onCreated(body.catalog, body.catalog.activities.filter((a) => a.activityGroup === activityGroup));
        return;
      }
      setError(body && "error" in body ? body.error.message : "That didn't save. Try again.");
    } catch {
      setError("Couldn't reach the guild hall. Check your connection and try again.");
    }
    setSaving(false);
  }

  const shell = (heading: string, children: ReactNode, onBack: () => void, next?: ReactNode) => (
    <div ref={top}>
      <Panel as="section" padding="lg" className="flex flex-col gap-4">
        <div>
          <Eyebrow>Create your own</Eyebrow>
          <h2 className="text-xl font-semibold wrap-anywhere">{heading}</h2>
        </div>
        {children}
        <ErrorNotice>{error}</ErrorNotice>
        <div className="flex gap-2">
          <Button variant="secondary" disabled={saving} onClick={onBack}>
            Back
          </Button>
          {next}
        </div>
      </Panel>
    </div>
  );

  if (catalog.ownFull) {
    return shell("Your list is full", <p>Delete one of your activities in Settings to make room.</p>, props.onBack);
  }

  if (step === "MATCHES") {
    return shell(
      "What do you call it?",
      <>
        <Input
          id={nameId}
          aria-label="What do you call it?"
          value={draft.name}
          maxLength={OWN_NAME_MAX_LENGTH}
          autoComplete="off"
          onChange={(e) => change({ name: e.target.value })}
        />
        {matches.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="text-lg font-semibold">Is it one of these?</h3>
            <ul className="flex flex-col gap-1">
              {matches.map((m) => (
                <SearchResult key={m.activity.group} match={m} onPick={onFound} />
              ))}
            </ul>
          </div>
        )}
      </>,
      props.onBack,
      <Button onClick={toKinds} className="flex-1">
        {matches.length > 0 ? "None of these" : "Next"}
      </Button>,
    );
  }

  if (step === "KIND" && category === null) {
    return shell(
      "What kind of thing is it?",
      <ul className="flex flex-col gap-1">
        {CATEGORIES.map((c) => (
          <li key={c}>
            <RowButton onClick={() => setCategory(c)}>{CATEGORY_LABELS[c]}</RowButton>
          </li>
        ))}
      </ul>,
      () => go("MATCHES"),
    );
  }

  if (step === "KIND") {
    return shell(
      "What is it most like?",
      <ul className="flex flex-col gap-1">
        {groups
          .filter((g) => g.versions[0].category === category)
          .map((g) => (
            <li key={g.group}>
              <RowButton onClick={() => toDetails(g)}>
                <ActivityName art={g.versions[0].art}>{g.label}</ActivityName>
                <span className="shrink-0 text-xs text-quiet">{g.skillName}</span>
              </RowButton>
            </li>
          ))}
      </ul>,
      () => setCategory(null),
      <Button onClick={() => toDetails(null)} className="flex-1">
        Nothing like it
      </Button>,
    );
  }

  const allowed = like === null || canBeLike(like);
  return shell(
    draft.name.trim(),
    <>
      {like && (
        <Button variant="link" onClick={() => onFound(like.versions)} className="self-start text-left text-sm">
          It&apos;s {like.label} after all
        </Button>
      )}
      {allowed ? (
        <OwnActivityFields draft={draft} groups={groups} firstCategory={category} disabled={saving} onChange={change} />
      ) : (
        <p>Nothing can be like {like!.label}. Go back and choose another.</p>
      )}
    </>,
    () => go("KIND"),
    allowed && (
      <Button onClick={create} disabled={saving} className="flex-1">
        {saving ? "Creating…" : "Create it"}
      </Button>
    ),
  );
}

/** How it compares with the activity it's like, and the skill it trains. Shared with the list in Settings. */
export function OwnActivityFields(props: {
  draft: OwnDraft;
  groups: readonly ActivityGroup[];
  /** The category listed first when any skill can be chosen. */
  firstCategory: Category | null;
  disabled: boolean;
  onChange: (change: Partial<OwnDraft>) => void;
}) {
  const { draft, groups, disabled, onChange } = props;
  const id = useId();
  const like = groups.find((g) => g.group === draft.like) ?? null;
  const skills = useMemo(() => skillsOf(groups.flatMap((g) => g.versions)), [groups]);

  if (like && hasActions(like)) {
    return (
      <p className="text-sm">
        {like.label} has separate actions, such as {actionName(like.versions[0]).toLowerCase()}. Yours counts in minutes and trains{" "}
        {like.skillName}.
      </p>
    );
  }

  const inCategory = like ? skills.filter((s) => s.category === like.versions[0].category) : [];
  const categories = [...CATEGORIES].sort((a, b) => Number(b === props.firstCategory) - Number(a === props.firstCategory));
  return (
    <>
      {like && (
        <fieldset className="flex flex-col gap-2" disabled={disabled}>
          <legend className="mb-1 font-semibold">Compared with {like.label}, it&apos;s…</legend>
          {OWN_DIFFICULTIES.map((d) => (
            <RadioRow key={d} name={`${id}-difficulty`} checked={draft.difficulty === d} onChange={() => onChange({ difficulty: d })}>
              {DIFFICULTY_LABELS[d]}
            </RadioRow>
          ))}
          <p className="text-sm text-quiet">A harder one needs less for the same XP.</p>
        </fieldset>
      )}
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-skill`} className="font-semibold">
          Skill it trains
        </label>
        <Select
          id={`${id}-skill`}
          value={draft.skillId ?? ""}
          disabled={disabled}
          onChange={(e) => onChange({ skillId: e.target.value || null })}
        >
          {like ? (
            <SkillOptions skills={inCategory} />
          ) : (
            <>
              <option value="">Choose a skill</option>
              {categories.map((c) => (
                <optgroup key={c} label={CATEGORY_LABELS[c]}>
                  <SkillOptions skills={skills.filter((s) => s.category === c && canTrainByStandard(s))} />
                </optgroup>
              ))}
            </>
          )}
        </Select>
        {!like && <p className="text-sm text-quiet">It counts in minutes.</p>}
      </div>
    </>
  );
}

function SkillOptions({ skills }: { skills: readonly SkillChoice[] }) {
  return skills.map((s) => (
    <option key={s.id} value={s.id}>
      {s.name}
    </option>
  ));
}
