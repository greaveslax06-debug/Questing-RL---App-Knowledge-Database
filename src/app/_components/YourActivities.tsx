"use client";

import { useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/categories";
import { DIFFICULTY_LABELS, OWN_CONFIRM_PARAM, OWN_NAME_MAX_LENGTH, type OwnActivityInput } from "@/lib/ownActivities";
import { createQuestHref } from "@/lib/quests";
import type {
  ActivitiesResponse,
  ActivityOption,
  ApiError,
  OwnActivitiesResponse,
  OwnActivityChanged,
  OwnActivityView,
} from "@/lib/types";
import { ActivityName } from "./Logbook";
import { OwnActivityFields, canBeLike, catalogGroups, readDraft, type OwnDraft } from "./OwnActivityForm";
import type { SheetUpdate } from "./SheetScreen";
import { Button, Card, ErrorNotice, Input, Notice, Panel, Select, buttonClass } from "./ui";

// The activities the player created, on the Settings screen: rename, change or delete each one, or
// create a quest from it. New ones are made on the log screen, where close matches come first.

const FAILED = "That didn't save. Try again.";
const COULD_NOT_REACH = "Couldn't reach the guild hall. Check your connection and try again.";

export function YourActivities({ canCreateQuests, onUpdate }: { canCreateQuests: boolean; onUpdate: SheetUpdate }) {
  const [own, setOwn] = useState<OwnActivitiesResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/own-activities", { cache: "no-store" });
        if (!res.ok) throw new Error();
        const body = (await res.json()) as OwnActivitiesResponse;
        if (!cancelled) setOwn(body);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function changed(result: OwnActivityChanged, line: string) {
    setOwn(result.own);
    setEditing(null);
    setNotice(line);
    onUpdate(result.character, result.events);
  }

  return (
    <Card className="flex flex-col gap-2 text-sm">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Your activities</h2>
        {own && own.activities.length > 0 && (
          <span className="text-quiet">
            {own.activities.length} / {own.max}
          </span>
        )}
      </div>
      {failed && <ErrorNotice>Your activities didn&apos;t load. Refresh the page to try again.</ErrorNotice>}
      {notice && <p role="status" className="text-quiet">{notice}</p>}
      {own && own.activities.length === 0 && (
        <p className="text-quiet">None yet. Create one from the log when nothing fits.</p>
      )}
      <ul className="flex flex-col gap-2">
        {own?.activities.map((activity) => (
          <li key={activity.id}>
            {editing === activity.id ? (
              <EditOwnActivity activity={activity} onCancel={() => setEditing(null)} onChanged={changed} />
            ) : (
              <div className="flex flex-col gap-2 rounded-md bg-row px-3 py-2">
                <ActivityName art={activity.art}>
                  <span className="text-base font-semibold wrap-anywhere">{activity.name}</span>
                  <span className="block text-quiet">{aboutOwn(activity)}</span>
                </ActivityName>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    size="xs"
                    aria-label={`Change ${activity.name}`}
                    onClick={() => {
                      setNotice(null);
                      setEditing(activity.id);
                    }}
                  >
                    Change
                  </Button>
                  {canCreateQuests && activity.canBeQuest && (
                    <Link
                      href={createQuestHref({ kind: "OWN", id: activity.id }, "STANDARD")}
                      aria-label={`Create a quest for ${activity.name}`}
                      className={buttonClass("secondary", "xs")}
                    >
                      Create a quest
                    </Link>
                  )}
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** "Like Run, harder. Trains Endurance." */
function aboutOwn({ like, difficulty, skillName }: OwnActivityView): string {
  const trains = `Trains ${skillName}`;
  if (!like) return trains;
  return `Like ${like.name}${difficulty === "SAME" ? "" : `, ${DIFFICULTY_LABELS[difficulty].toLowerCase()}`}. ${trains}`;
}

type Change = { kind: "SAVE"; input: OwnActivityInput } | { kind: "DELETE" };

function EditOwnActivity(props: {
  activity: OwnActivityView;
  onCancel: () => void;
  onChanged: (result: OwnActivityChanged, line: string) => void;
}) {
  const { activity } = props;
  const id = useId();
  const [draft, setDraft] = useState<OwnDraft>({
    name: activity.name,
    like: activity.like?.activityGroup ?? null,
    difficulty: activity.difficulty,
    skillId: activity.skillId,
  });
  const [catalog, setCatalog] = useState<readonly ActivityOption[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  /** What waits for the player's yes, with what it does. */
  const [question, setQuestion] = useState<{ change: Change; text: string; confirm: boolean } | null>(null);
  const groups = useMemo(() => catalogGroups(catalog ?? []), [catalog]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/activities");
        if (!res.ok) throw new Error();
        const { activities } = (await res.json()) as ActivitiesResponse;
        if (!cancelled) setCatalog(activities);
      } catch {
        if (!cancelled) setError("The catalog didn't load. Close this and try again.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function change(next: Partial<OwnDraft>) {
    setDraft((d) => ({ ...d, ...next }));
    setError(null);
  }

  function changeLike(group: string) {
    const like = groups.find((g) => g.group === group);
    change({ like: like?.group ?? null, skillId: like?.versions[0].skillId ?? null, difficulty: "SAME" });
  }

  async function send(what: Change, confirm: boolean) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/own-activities/${encodeURIComponent(activity.id)}${confirm ? `?${OWN_CONFIRM_PARAM}=true` : ""}`,
        what.kind === "DELETE"
          ? { method: "DELETE" }
          : { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(what.input) },
      );
      const body = (await res.json().catch(() => null)) as OwnActivityChanged | ApiError | null;
      if (res.ok && body && "own" in body) {
        props.onChanged(body, what.kind === "DELETE" ? `Deleted ${activity.name}.` : "Saved.");
        return;
      }
      if (body && "error" in body && body.error.code === "OWN_QUEST_WARNING") {
        setQuestion({ change: what, text: body.error.message, confirm: true });
      } else {
        setQuestion(null);
        setError(body && "error" in body ? body.error.message : FAILED);
      }
    } catch {
      setQuestion(null);
      setError(COULD_NOT_REACH);
    }
    setSaving(false);
  }

  function save() {
    const read = readDraft(draft);
    if (!read.ok) return setError(read.message);
    send({ kind: "SAVE", input: read.input }, false);
  }

  const held = saving || question !== null;
  return (
    <Panel className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-name`} className="font-semibold">
          Name
        </label>
        <Input
          id={`${id}-name`}
          value={draft.name}
          maxLength={OWN_NAME_MAX_LENGTH}
          autoComplete="off"
          disabled={held}
          onChange={(e) => change({ name: e.target.value })}
        />
      </div>
      {catalog && (
        <>
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-like`} className="font-semibold">
              Most like
            </label>
            <Select id={`${id}-like`} value={draft.like ?? ""} disabled={held} onChange={(e) => changeLike(e.target.value)}>
              <option value="">Nothing in the catalog</option>
              {CATEGORIES.map((c) => (
                <optgroup key={c} label={CATEGORY_LABELS[c]}>
                  {groups
                    .filter((g) => g.versions[0].category === c && canBeLike(g))
                    .map((g) => (
                      <option key={g.group} value={g.group}>
                        {g.label}
                      </option>
                    ))}
                </optgroup>
              ))}
            </Select>
          </div>
          <OwnActivityFields
            draft={draft}
            groups={groups}
            firstCategory={activity.category}
            disabled={held}
            onChange={change}
          />
          <p className="text-quiet">A new name shows everywhere. Other changes count from your next log.</p>
        </>
      )}
      <ErrorNotice>{error}</ErrorNotice>
      {question ? (
        <Notice role="alert" className="flex flex-col gap-3">
          <p>{question.text}</p>
          <div className="flex gap-2">
            <Button variant="secondary" disabled={saving} onClick={() => setQuestion(null)} className="flex-1">
              Keep it
            </Button>
            <Button disabled={saving} onClick={() => send(question.change, question.confirm)} className="flex-1">
              {question.change.kind === "DELETE" ? (question.confirm ? "Delete anyway" : "Delete") : "Save anyway"}
            </Button>
          </div>
        </Notice>
      ) : (
        <>
          <Button
            variant="link"
            disabled={saving}
            onClick={() =>
              setQuestion({
                change: { kind: "DELETE" },
                text: `Delete ${activity.name}? Its logs and their XP stay.`,
                confirm: false,
              })
            }
            className="self-start text-sm"
          >
            Delete activity
          </Button>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={props.onCancel}>
              Cancel
            </Button>
            <Button onClick={save} disabled={saving || catalog === null} className="flex-1">
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        </>
      )}
    </Panel>
  );
}
