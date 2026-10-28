import type { Project, Blueprint, ComponentNode } from "../../types/blueprint";
import type {
  FeatureRecord,
  FeatureDraft,
  FeatureImplementation,
} from "../../types/featureImplementation";
import { getProductPlan } from "../../project/productPlan";
import { parseFeatureWorkspace } from "./featureDiscovery";
import { planFeature } from "./featurePlanner";
import { featurePrompt } from "./featurePrompts";
const mergeBy = <T>(before: T[], after: T[], key: (item: T) => string) => {
  const map = new Map(before.map((v) => [key(v), v]));
  for (const v of after) map.set(key(v), v);
  return [...map.values()];
};
export function saveFeatureRecord(
  project: Project,
  record: FeatureRecord,
): Project {
  const records = parseFeatureWorkspace(
    project.blueprint.featureWorkspace,
  ).records;
  if (
    !records.some((r) => r.draft.id === record.draft.id) &&
    records.length >= 20
  )
    throw new Error(
      "This project has 20 saved feature plans. Continue an existing plan before adding another.",
    );
  const next = {
    ...project,
    updatedAt: new Date().toISOString(),
    blueprint: {
      ...project.blueprint,
      featureWorkspace: {
        version: 1 as const,
        records: mergeBy(records, [record], (r) => r.draft.id),
      },
    },
  };
  if (new TextEncoder().encode(JSON.stringify(next.blueprint)).length > 950000)
    throw new Error(
      "This blueprint is near its cloud document limit. Keep the draft locally and reduce saved project detail before adding this plan.",
    );
  return next;
}
export function approveFeature(project: Project, draft: FeatureDraft): Project {
  const old = parseFeatureWorkspace(
    project.blueprint.featureWorkspace,
  ).records.find((r) => r.draft.id === draft.id);
  if (old?.status === "approved") return project;
  const plan = planFeature(project, draft);
  return reconcileFeature(
    saveFeatureRecord(project, {
      version: 1,
      draft,
      title: plan.name,
      status: "approved",
      approvedAt: new Date().toISOString(),
    }),
    plan,
  );
}
export function reconcileFeature(
  project: Project,
  feature: FeatureImplementation,
): Project {
  const b = project.blueprint,
    base = getProductPlan(project, false),
    draftRecord = parseFeatureWorkspace(b.featureWorkspace).records.find(
      (r) => r.draft.id === feature.id,
    );
  if (draftRecord?.status !== "approved") return project;
  const page = feature.page;
  const pageSpec = {
    id: page.id,
    name: page.name,
    route: page.path,
    purpose: page.purpose,
    userGoal: page.userGoal,
    role: feature.user,
    authRequired: page.type === "protected" || page.type === "admin",
    components: page.keyComponents,
    fields: feature.files[0]?.inputs || [],
    buttons: feature.flow.map((s) => ({
      label: s.label,
      action: s.action,
      result: s.success,
    })),
    dataRead: feature.tables.map((t) => t.name),
    dataWritten: feature.tables.map((t) => t.name),
    services: feature.endpoints.map((e) => e.path),
    states: {
      loading: "Show actual pending work.",
      empty: feature.flow[0].empty,
      success: feature.flow.at(-1)!.success,
      error: "Preserve the draft; show the safe failure and retry.",
      permission: "Deny at the trusted boundary without leaking private data.",
    },
    responsive:
      "Keep actions, progress and results accessible from 360px to desktop.",
    accessibility: b.uiux.accessibilityChecklist,
    acceptanceCriteria: feature.tests.map((t) => t.expected),
  };
  const mergedPages = mergeBy(base.pages, [pageSpec], (p) => p.route);
  const knownCategories = new Set(base.decisions.map((d) => d.category));
  const decisions = [
    ...base.decisions,
    ...feature.decisions.filter((d) => !knownCategories.has(d.category)),
  ];
  const requirement = {
    ...feature.requirements,
    mustHaveFeatures: mergeBy(
      base.requirements.mustHaveFeatures,
      feature.requirements.mustHaveFeatures,
      (f) => f.id,
    ),
    dataRequirements: mergeBy(
      base.requirements.dataRequirements,
      feature.requirements.dataRequirements,
      (d) => d.name,
    ),
  };
  const plan = {
    ...base,
    requirements: requirement,
    decisions,
    pages: mergedPages,
    features: mergeBy(
      base.features,
      [
        {
          id: feature.id,
          name: feature.name,
          what: feature.request,
          why: feature.purpose,
          userExperience: feature.flow.map((s) => s.label),
          frontend: feature.components.join(", "),
          backend:
            feature.endpoints.map((e) => e.path).join(", ") ||
            "No new backend operation",
          database:
            feature.tables.map((t) => t.name).join(", ") ||
            "No new persistent entity",
          security: feature.security.join("\n"),
          edgeCases: feature.edgeCases,
          testing: feature.tests.map(
            (t) => `${t.action} Expected: ${t.expected}`,
          ),
          doneWhen: feature.done,
        },
      ],
      (f) => f.id,
    ),
    tasks: base.tasks.filter((t) => !t.id.startsWith(feature.id + "_task_")),
  };
  const roadTasks = feature.tasks.map((t, index) => ({
    id: t.id,
    title: `${feature.name} · ${t.title}`,
    description: t.goal,
    estimatedHours: requirement.userSkillLevel === "beginner" ? 2 : 1,
    completed: t.completed,
    criticalBeginnerPitfall: t.commonMistakes[0],
    deliverable: t.expectedResult.join("; "),
    dependencies: index ? [feature.tasks[index - 1].id] : [],
    reason: t.why,
    definitionOfDone: t.definitionOfDone.join("; "),
    verificationMethod: t.tests.join("; "),
    relatedScreen: "feature_builder" as const,
    source: "User Added Feature" as const,
  }));
  const stack = { ...b.overview.recommendedStack };
  for (const cat of ["backend", "database", "authentication"] as const) {
    if (!knownCategories.has(cat)) {
      const proposed = decisions.find((d) => d.category === cat);
      if (proposed)
        stack[cat === "authentication" ? "auth" : cat] = proposed.selected.name;
    }
  }
  const dbId = decisions.find((d) => d.category === "database")?.selected.id;
  const engine: Blueprint["database"]["databaseEngine"] = knownCategories.has(
    "database",
  )
    ? b.database.databaseEngine
    : dbId === "firestore"
      ? "Firebase Firestore"
      : dbId === "supabase"
        ? "PostgreSQL (Supabase)"
        : dbId === "neon"
          ? "PostgreSQL (Neon)"
          : dbId === "mongodb"
            ? "MongoDB"
            : dbId === "d1"
              ? "SQLite"
              : b.database.databaseEngine;
  const componentNames = new Set<string>();
  const visitComponents = (nodes: ComponentNode[]) => {
    for (const node of nodes) {
      componentNames.add(node.name);
      visitComponents(node.children || []);
    }
  };
  visitComponents(b.frontend.componentTree);
  const next: Project = {
    ...project,
    needsLogin: requirement.authentication.required,
    needsAI: requirement.aiRequirements.length > 0,
    needsPayments: requirement.payments.enabled,
    needsRealtime: requirement.realtimeRequirements.length > 0,
    updatedAt: new Date().toISOString(),
    blueprint: {
      ...b,
      productPlan: plan,
      overview: { ...b.overview, recommendedStack: stack },
      pages: mergeBy(b.pages, [page], (p) => p.path),
      frontend: {
        ...b.frontend,
        componentTree: mergeBy(
          b.frontend.componentTree,
          feature.components
            .filter((name) => !componentNames.has(name))
            .map((name) => ({
              id: `${feature.id}_${name}`,
              name,
              type: "widget" as const,
              description: `Planned ${feature.name} component`,
            })),
          (c) => c.name,
        ),
      },
      backend: {
        ...b.backend,
        backendFramework: stack.backend,
        authStrategy: requirement.authentication.rationale,
        endpoints: mergeBy(
          b.backend.endpoints,
          feature.endpoints,
          (e) => `${e.method}:${e.path}`,
        ),
        businessLogicServices: mergeBy(
          b.backend.businessLogicServices,
          [{ name: feature.name, responsibility: feature.purpose }],
          (s) => s.name,
        ),
      },
      database: {
        ...b.database,
        featureSchemaDrafts: {
          ...b.database.featureSchemaDrafts,
          ...(feature.tables.length ? { [feature.id]: feature.schema } : {}),
        },
        databaseEngine: engine,
        tables: mergeBy(b.database.tables, feature.tables, (t) => t.name),
        relationships: mergeBy(
          b.database.relationships,
          feature.relationships,
          (r) => `${r.fromTable}.${r.fromField}:${r.toTable}.${r.toField}`,
        ),
      },
      authentication: {
        ...b.authentication,
        needed: requirement.authentication.required,
        methods: requirement.authentication.methods,
        userRoles: requirement.userRoles.map((u) => u.name),
        protectedPages: [
          ...new Set([
            ...(b.authentication?.protectedPages || []),
            ...plan.pages.filter((p) => p.authRequired).map((p) => p.route),
          ]),
        ],
      },
      roadmap: mergeBy(
        b.roadmap
          .map((p) => ({
            ...p,
            tasks: p.tasks.filter(
              (t) => !feature.tasks.some((ft) => ft.id === t.id),
            ),
          }))
          .filter((p) => p.id !== feature.id),
        [
          {
            id: feature.id,
            phaseNumber:
              b.roadmap.find((p) => p.id === feature.id)?.phaseNumber ||
              Math.max(0, ...b.roadmap.map((p) => p.phaseNumber)) + 1,
            phaseName: `Feature: ${feature.name}`,
            summary: feature.purpose,
            estimatedHoursTotal: roadTasks.reduce(
              (n, t) => n + t.estimatedHours,
              0,
            ),
            tasks: roadTasks,
          },
        ],
        (p) => p.id,
      ),
      testing: mergeBy(
        b.testing,
        feature.tests.map((t) => ({
          id: `${feature.id}_test_${t.id}`,
          title: `${feature.name}: ${t.type} (${t.id})`,
          type: "Manual Smoke Test" as const,
          steps: [t.action, `On failure: ${t.failure}`],
          expectedResult: t.expected,
        })),
        (t) => t.id,
      ),
      security: mergeBy(
        b.security,
        [
          {
            id: `${feature.id}_security`,
            category: "Database Safety" as const,
            title: `${feature.name} security`,
            doThis: feature.security.join("\n"),
            neverDoThis:
              "Trust client-supplied ownership, privileges, prices or unchecked model output.",
            codeGood:
              "validate → authenticate when required → authorize resource → perform bounded operation",
            codeBad: "trust(request.userId || request.role || model.action)",
            explanation: feature.purpose,
          },
        ],
        (s) => s.id,
      ),
      promptGenerator: mergeBy(
        b.promptGenerator,
        [
          {
            id: `${feature.id}_prompt`,
            category: "Project Scaffolding" as const,
            targetTool: feature.tools.coding.name,
            title: `Build ${feature.name}`,
            contextSummary: feature.purpose,
            promptContent: featurePrompt(project, feature),
          },
        ],
        (p) => p.id,
      ),
      geminiData: {
        ...b.geminiData,
        productRequirements: requirement,
        ...(feature.ai
          ? {
              ai: {
                ...b.geminiData?.ai,
                provider: feature.ai.provider,
                capabilities: requirement.aiRequirements,
              },
            }
          : {}),
      },
    },
  };
  if (new TextEncoder().encode(JSON.stringify(next.blueprint)).length > 950000)
    throw new Error(
      "The proposed feature would exceed this blueprint’s safe cloud size. Your existing project has not changed; keep the feature draft and reduce scope.",
    );
  return next;
}
/** Tool changes rebuild the existing blueprint; reapply approved additive contracts. */
export function reconcileApprovedFeatures(project: Project): Project {
  return parseFeatureWorkspace(project.blueprint.featureWorkspace)
    .records.filter((r) => r.status === "approved")
    .reduce(
      (current, record) =>
        reconcileFeature(current, planFeature(current, record.draft)),
      project,
    );
}

export function withApprovedFeatureTasks(
  project: Project,
  base: ReturnType<typeof getProductPlan>,
) {
  const records = parseFeatureWorkspace(
    project.blueprint.featureWorkspace,
  ).records.filter((r) => r.status === "approved");
  if (!records.length) return base;
  return {
    ...base,
    tasks: [
      ...base.tasks.filter(
        (t) => !records.some((r) => t.id.startsWith(r.draft.id + "_task_")),
      ),
      ...records.flatMap((r) => planFeature(project, r.draft).tasks),
    ],
  };
}
export function persistedBuildTasks(
  project: Project,
  tasks: ReturnType<typeof getProductPlan>["tasks"],
) {
  const records = parseFeatureWorkspace(
    project.blueprint.featureWorkspace,
  ).records;
  return tasks.filter(
    (t) => !records.some((r) => t.id.startsWith(r.draft.id + "_task_")),
  );
}
