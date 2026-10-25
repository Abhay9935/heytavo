import type { DesignWorkspaceState } from "../data/designs/types";
export const emptyDesignWorkspace = (): DesignWorkspaceState => ({
  version: 1,
  savedDesigns: [],
  favoriteDesigns: [],
  collections: [],
  designLessonsCompleted: [],
  designChallengesCompleted: [],
  activityDates: [],
});
const list = (value: unknown, max = 600) =>
  Array.isArray(value)
    ? [
        ...new Set(
          value.filter(
            (s): s is string => typeof s === "string" && s.length <= 120,
          ),
        ),
      ].slice(0, max)
    : [];
export function parseDesignWorkspace(value: unknown): DesignWorkspaceState {
  const v =
    value && typeof value === "object"
      ? (value as Partial<DesignWorkspaceState>)
      : {};
  return {
    version: 1,
    savedDesigns: list(v.savedDesigns),
    favoriteDesigns: list(v.favoriteDesigns),
    collections: Array.isArray(v.collections)
      ? v.collections
          .filter(
            (c) => c && typeof c.id === "string" && typeof c.name === "string",
          )
          .slice(0, 20)
          .map((c) => ({
            id: c.id.slice(0, 100),
            name: c.name.slice(0, 80),
            designIds: list(c.designIds, 200),
          }))
      : [],
    designLessonsCompleted: list(v.designLessonsCompleted),
    designChallengesCompleted: list(v.designChallengesCompleted),
    activityDates: list(v.activityDates, 370)
      .filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s))
      .sort(),
    ...(typeof v.lastDesign === "string"
      ? { lastDesign: v.lastDesign.slice(0, 120) }
      : {}),
    ...(typeof v.lastChallenge === "string"
      ? { lastChallenge: v.lastChallenge.slice(0, 120) }
      : {}),
  };
}
export type DesignAction =
  | { type: "save" | "favorite"; id: string }
  | { type: "lesson" | "challenge"; id: string; completed: boolean }
  | { type: "collection"; id: string; name: string }
  | { type: "collect"; collectionId: string; id: string }
  | { type: "view"; id: string }
  | { type: "challenge-view"; id: string };
export function reduceDesignWorkspace(
  state: DesignWorkspaceState,
  action: DesignAction,
  date = new Date(),
): DesignWorkspaceState {
  const next = parseDesignWorkspace(state),
    today = new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  const toggle = (values: string[]) =>
    values.includes(action.id)
      ? values.filter((id) => id !== action.id)
      : [...values, action.id];
  if (["save", "favorite", "collect"].includes(action.type))
    next.lastDesign = action.id;
  if (action.type === "save") next.savedDesigns = toggle(next.savedDesigns);
  if (action.type === "favorite")
    next.favoriteDesigns = toggle(next.favoriteDesigns);
  if (action.type === "challenge") next.lastChallenge = action.id;
  if (action.type === "lesson" || action.type === "challenge") {
    const key =
      action.type === "lesson"
        ? "designLessonsCompleted"
        : "designChallengesCompleted";
    next[key] = action.completed
      ? [...new Set([...next[key], action.id])]
      : next[key].filter((id) => id !== action.id);
    if (action.completed)
      next.activityDates = [...new Set([...next.activityDates, today])].slice(
        -370,
      );
  }
  if (action.type === "collection") {
    if (
      !next.collections.some((c) => c.id === action.id) &&
      next.collections.length < 20
    )
      next.collections.push({
        id: action.id,
        name: action.name.trim().slice(0, 80),
        designIds: [],
      });
  }
  if (action.type === "collect")
    next.collections = next.collections.map((c) =>
      c.id === action.collectionId
        ? { ...c, designIds: toggle(c.designIds).slice(0, 200) }
        : c,
    );
  if (action.type === "view") next.lastDesign = action.id;
  if (action.type === "challenge-view") next.lastChallenge = action.id;
  return next;
}
export function designProgress(state: DesignWorkspaceState, now = new Date()) {
  let streak = 0;
  const dates = new Set(state.activityDates),
    cursor = new Date(now);
  const key = (d: Date) =>
    new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
  if (!dates.has(key(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (dates.has(key(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return {
    designLessonsCompleted: state.designLessonsCompleted.length,
    designChallengesCompleted: state.designChallengesCompleted.length,
    savedDesigns: state.savedDesigns.length,
    favoriteDesigns: state.favoriteDesigns.length,
    designStreak: streak,
    designLevel:
      1 +
      Math.floor(
        (state.designLessonsCompleted.length +
          state.designChallengesCompleted.length * 2) /
          5,
      ),
  };
}
