import type { Project } from '../types/blueprint';

export function PlanReview({ project }: { project: Project }) {
  const { productPlan: plan, database, backend } = project.blueprint;
  if (!plan) return null;
  const routes = plan.pages.map((page) => page.route);
  const tables = database.tables.map((t) => t.name);
  const operations = backend.endpoints.map((e) => e.method + ' ' + e.path);
  const unresolved = [...plan.requirements.unanswered];
  for (const values of [routes, tables, operations]) {
    if (new Set(values).size !== values.length)
      unresolved.push('Review duplicate names in ' + values.join(', '));
  }
  if (plan.pages.some((p) => p.authRequired) && !plan.requirements.authentication.required)
    unresolved.push('This plan has restricted pages and no sign-in. Resolve the access policy.');
  for (const relation of database.relationships) {
    const found = (table: string, field: string) =>
      database.tables.some((t) => t.name === table && t.fields.some((f) => f.name === field));
    if (!found(relation.fromTable, relation.fromField) || !found(relation.toTable, relation.toField))
      unresolved.push('Review the link from ' + relation.fromTable + ' to ' + relation.toTable);
  }
  function download() {
    const contract = {
      title: project.title,
      ...plan,
      tables: database.tables,
      relationships: database.relationships,
      operations: backend.endpoints,
      unresolved,
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(contract, null, 2)], { type: 'application/json' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'heytavo-plan.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  return (
    <details className="text-sm rounded-xl border border-ui-line p-3 break-words">
      <summary className="cursor-pointer font-semibold">
        Planned scope · {routes.length} pages · {tables.length} tables · {operations.length} API
        operations
      </summary>
      <dl className="space-y-2 my-3">
        {(
          [
            ['Audience', plan.requirements.targetUsers],
            ['Pages', routes],
            ['Data', tables],
            ['Operations', operations],
            ['Open decisions', unresolved],
          ] as const
        ).map(([label, items]) => (
          <div key={label}>
            <dt className="font-bold">{label}</dt>
            <dd className="text-ui-muted">{items.join(' · ') || 'None'}</dd>
          </div>
        ))}
      </dl>
      <button type="button" className="tool-button" onClick={download}>
        Download blueprint JSON
      </button>
    </details>
  );
}
