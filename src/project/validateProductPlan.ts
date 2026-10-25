import type { ProductPlan } from "../types/projectRequirements.ts";
const record = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
const strings = (v: unknown) =>
  Array.isArray(v) && v.every((s) => typeof s === "string");
const fields = (v: unknown, keys: string[]) =>
  keys.every((key) => typeof record(v)[key] === "string");
const rows = (v: unknown, valid: (row: unknown) => boolean) =>
  Array.isArray(v) && v.every(valid);
/** Reject malformed optional plans and let the established blueprint loader recover. */
export function isProductPlan(value: unknown): value is ProductPlan {
  const p = record(value),
    r = record(p.requirements),
    d = record(r.designPreferences);
  return (
    p.version === 1 &&
    r.version === 1 &&
    fields(r, [
      "idea",
      "problem",
      "existingSolution",
      "primaryGoal",
      "budget",
      "deadline",
      "projectContext",
      "userSkillLevel",
      "domain",
    ]) &&
    [
      "targetUsers",
      "technicalConstraints",
      "successCriteria",
      "unanswered",
    ].every((k) => strings(r[k])) &&
    rows(
      r.userRoles,
      (u) =>
        fields(u, ["id", "name", "goal"]) && strings(record(u).permissions),
    ) &&
    Array.isArray(r.userRoles) &&
    r.userRoles.length > 0 &&
    rows(r.coreUserJourney, (s) =>
      fields(s, ["id", "label", "outcome", "roleId"]),
    ) &&
    rows(r.mustHaveFeatures, (f) =>
      fields(f, ["id", "name", "outcome", "priority", "origin"]),
    ) &&
    rows(r.futureFeatures, (f) =>
      fields(f, ["id", "name", "outcome", "priority", "origin"]),
    ) &&
    rows(
      r.dataRequirements,
      (x) =>
        fields(x, ["name", "purpose", "owner", "retention"]) &&
        typeof record(x).private === "boolean",
    ) &&
    typeof record(r.authentication).required === "boolean" &&
    strings(record(r.authentication).methods) &&
    fields(r.authentication, ["publicAccess", "rationale", "origin"]) &&
    rows(
      r.aiRequirements,
      (a) =>
        fields(a, ["id", "capability", "output", "validation", "fallback"]) &&
        strings(record(a).context),
    ) &&
    typeof record(r.payments).enabled === "boolean" &&
    typeof record(r.payments).online === "boolean" &&
    fields(r.payments, ["model"]) &&
    strings(r.realtimeRequirements) &&
    typeof record(r.uploads).enabled === "boolean" &&
    fields(r.uploads, ["purpose"]) &&
    typeof record(r.notifications).enabled === "boolean" &&
    strings(record(r.notifications).triggers) &&
    fields(r.platform, ["kind"]) &&
    fields(d, ["style", "navigation", "density", "theme"]) &&
    strings(d.accessibility) &&
    rows(p.decisions, (x) => {
      const v = record(x);
      return (
        fields(v, ["category", "reason", "selectedBy"]) &&
        fields(v.selected, [
          "id",
          "name",
          "provider",
          "category",
          "responsibility",
          "difficulty",
          "cost",
          "limitation",
          "website",
        ]) &&
        strings(record(v.selected).capabilities) &&
        rows(
          v.alternatives,
          (t) =>
            fields(t, [
              "id",
              "name",
              "responsibility",
              "difficulty",
              "cost",
              "limitation",
              "website",
            ]) && strings(record(t).capabilities),
        ) &&
        rows(v.criteria, (c) => fields(c, ["name", "value"]))
      );
    }) &&
    fields(p.dashboard, ["primaryGoal", "layout"]) &&
    fields(record(p.dashboard).primaryAction, ["label", "screen"]) &&
    rows(
      record(p.dashboard).widgets,
      (w) =>
        fields(w, ["id", "kind", "title", "purpose"]) &&
        strings(record(w).items) &&
        strings(record(w).roles) &&
        fields(record(w).action, ["label", "screen"]),
    ) &&
    rows(
      p.pages,
      (x) =>
        fields(x, [
          "id",
          "name",
          "route",
          "purpose",
          "userGoal",
          "role",
          "responsive",
        ]) &&
        [
          "components",
          "fields",
          "dataRead",
          "dataWritten",
          "services",
          "accessibility",
          "acceptanceCriteria",
        ].every((k) => strings(record(x)[k])) &&
        fields(record(x).states, [
          "loading",
          "empty",
          "success",
          "error",
          "permission",
        ]) &&
        rows(record(x).buttons, (b) =>
          fields(b, ["label", "action", "result"]),
        ),
    ) &&
    rows(
      p.features,
      (x) =>
        fields(x, [
          "id",
          "name",
          "what",
          "why",
          "frontend",
          "backend",
          "database",
          "security",
        ]) &&
        ["userExperience", "edgeCases", "testing", "doneWhen"].every((k) =>
          strings(record(x)[k]),
        ),
    ) &&
    rows(
      p.tasks,
      (x) =>
        fields(x, [
          "id",
          "phase",
          "title",
          "goal",
          "why",
          "prompt",
          "nextStep",
          "example",
        ]) &&
        [
          "prerequisites",
          "whatYouBuild",
          "filesToCreate",
          "filesToModify",
          "implementation",
          "dataFlow",
          "expectedResult",
          "tests",
          "commonMistakes",
          "definitionOfDone",
        ].every((k) => strings(record(x)[k])) &&
        rows(record(x).troubleshooting, (t) => fields(t, ["problem", "fix"])) &&
        typeof record(x).completed === "boolean",
    ) &&
    Array.isArray(p.tasks) &&
    p.tasks.length > 0 &&
    fields(p, ["generatedFrom"])
  );
}
