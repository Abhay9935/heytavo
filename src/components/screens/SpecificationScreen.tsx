import '../../styles/workspace-tools.css';
import React, { useMemo } from 'react';
import { Braces, CheckCircle2, Database, FileCheck2, Route, ShieldAlert } from 'lucide-react';
import { planningBlueprint } from '../../project/productPlan';
import type { Project } from '../../types/blueprint';

export const SpecificationScreen: React.FC<{ project: Project }> = ({ project }) => {
  const bp = useMemo(() => planningBlueprint(project), [project]);
  const nonFunctional = useMemo(
    () => [
      ...bp.uiux.accessibilityChecklist.map((value) => ({ type: 'Accessibility', value })),
      ...bp.security.map((item) => ({ type: `Security · ${item.category}`, value: item.doThis })),
      ...(bp.deployment.preLaunchChecklist || []).map((value) => ({ type: 'Release', value })),
    ],
    [bp],
  );

  const errors = bp.backend.endpoints.flatMap((endpoint) =>
    (endpoint.commonErrors || []).map((error) => `${endpoint.method} ${endpoint.path}: ${error}`),
  );
  const acceptance = bp.testing.map((test) => ({
    title: test.title,
    expected: test.expectedResult,
    steps: test.steps,
  }));

  const [view, setView] = React.useState('Requirements');
  const views = ['Requirements', 'Data & APIs', 'Quality checks', 'All sections'];
  return (
    <div className="workspace-tool">
      <header className="tool-heading">
        <div>
          <span className="tool-tag">
            <FileCheck2 size={17} />
            Blueprint
          </span>
          <h1>Project Specification</h1>
          <p>
            {project.appIdea || bp.overview.summary}
          </p>
        </div>
      </header>
      <div className="tool-actions">
        <div className="tool-options" role="group" aria-label="Specification sections">
          {views.map((label) => (
            <button key={label} aria-pressed={view === label} onClick={() => setView(label)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {(view === 'Requirements' || view === 'All sections') && (
        <section className="max-w-4xl">
          <h2 className="text-xl font-semibold mb-4">Requirements by page</h2>
          {bp.pages !== project.blueprint.pages && <details className="mb-4 text-ui-warning">
            <summary>Suggested routes differ from the saved blueprint. Review original pages</summary>
            {project.blueprint.pages.map(page => <p key={page.id}>{page.name} · {page.path} — {page.purpose}</p>)}
          </details>}
          {!bp.pages.length && <p>No requirements have been saved yet.</p>}
          {bp.pages.map((page, index) => {
            const spec = bp.productPlan?.pages.find(candidate => candidate.route === page.path);
            const goal = page.userGoal || page.purpose;
            const actor = page.whoUsesIt || bp.overview.targetUser;
            const checks = spec?.acceptanceCriteria || [];
            return <details key={project.id + page.id} open={index === 0} className="requirement">
              <summary><code className="text-ui-accent mr-4">{page.path}</code>{page.name}</summary>
              <div className="p-5 space-y-3 text-ui-body">
                {actor && actor !== goal && <p><strong>Audience</strong> · {actor}</p>}
                {goal && <p>{goal}</p>}
                {page.purpose && page.purpose !== goal && <p>{page.purpose}</p>}
                {!!page.actionsAvailable?.length && <p>Actions · {page.actionsAvailable.join(' · ')}</p>}
                <h3 className="font-semibold text-ui-ink">Acceptance criteria</h3>
                {checks.length ? <ul className="list-disc pl-5 space-y-2">
                  {checks.map((check,i) => <li key={i}>{check}</li>)}
                </ul> : <p>No route-specific checks saved. Review the project’s quality checks.</p>}
              </div>
            </details>;
          })}
        </section>
      )}

      {(view === 'Data & APIs' || view === 'All sections') && (
        <section className="grid items-start xl:grid-cols-[1.05fr_.95fr] gap-4">
          <SpecCard icon={Database} title="Data models" empty="No saved data models yet.">
            {bp.database.tables.map((table) => (
              <div key={table.id} className="rounded-xl border border-ui-line bg-ui-inset p-3">
                <div className="text-xs font-semibold text-ui-ink">{table.name}</div>
                <p className="text-xs text-ui-muted mt-1">{table.description}</p>
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {table.fields.map((field) => (
                    <span
                      key={field.name}
                      className="px-2 py-1 rounded-md border border-ui-accent/25 text-xs text-ui-accent-secondary"
                    >
                      <strong>{field.name}</strong> · {field.type}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </SpecCard>
          <SpecCard
            icon={Route}
            title="API contracts"
            empty="No backend API contracts were saved for this project."
          >
            {bp.backend.endpoints.map((endpoint) => (
              <div key={endpoint.id} className="rounded-xl border border-ui-line bg-ui-inset p-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-ui-success">{endpoint.method}</span>
                  <code className="text-[13px] text-ui-body">{endpoint.path}</code>
                  {endpoint.authRequired && (
                    <span className="ml-auto text-[11px] uppercase text-ui-warning">Auth</span>
                  )}
                </div>
                <p className="text-xs text-ui-muted mt-2">{endpoint.summary}</p>
                <div className="grid sm:grid-cols-2 gap-2 mt-3">
                  <Mini label="Request" value={endpoint.requestPayload || 'No body documented'} />
                  <Mini label="Response" value={endpoint.responsePayload || 'No response documented'} />
                </div>
              </div>
            ))}
          </SpecCard>
        </section>
      )}

      {(view === 'Quality checks' || view === 'All sections') && (
        <section className="grid items-start xl:grid-cols-3 gap-4">
          <SpecCard
            icon={Braces}
            title="Non-functional requirements"
            empty="No saved accessibility, security, or release requirements yet."
          >
            {nonFunctional.map((item, index) => (
              <div key={`${item.type}:${index}`} className="rounded-xl border border-ui-line p-3">
                <div className="text-[11px] uppercase tracking-wider text-ui-accent">{item.type}</div>
                <p className="text-xs text-ui-muted leading-5 mt-1">{item.value}</p>
              </div>
            ))}
          </SpecCard>
          <SpecCard
            icon={ShieldAlert}
            title="Validation & error states"
            empty="No API error states were documented yet."
          >
            {errors.map((item, index) => (
              <SpecRow key={`${item}:${index}`} index={index + 1} text={item} />
            ))}
          </SpecCard>
          <SpecCard
            icon={CheckCircle2}
            title="Acceptance criteria"
            empty="No saved test cases exist yet, so acceptance criteria are not claimed."
          >
            {acceptance.map((item, index) => (
              <div
                key={`${item.title}:${index}`}
                className="rounded-xl border border-ui-success/25 bg-emerald-500/[.025] p-3"
              >
                <div className="text-[13px] font-semibold text-ui-ink">{item.title}</div>
                <div className="text-xs text-ui-success mt-2">Expected: {item.expected}</div>
                <div className="text-[11px] text-ui-muted mt-1">
                  {item.steps.length} verification step{item.steps.length === 1 ? '' : 's'}
                </div>
              </div>
            ))}
          </SpecCard>
        </section>
      )}
    </div>
  );
};

const SpecCard: React.FC<{
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  empty: string;
  children: React.ReactNode;
}> = ({ icon: Icon, title, empty, children }) => {
  const items = React.Children.toArray(children);
  return (
    <section className="tool-card">
      <div className="flex items-center gap-2 text-base font-bold text-ui-ink">
        <Icon className="w-4 h-4 text-ui-accent-secondary" />
        {title}
        <span className="ml-auto tool-count">{items.length}</span>
      </div>
      <div className="space-y-2 mt-4">
        {items.length ? (
          items
        ) : (
          <div className="rounded-xl border border-dashed border-ui-line p-4 text-[13px] text-ui-muted">
            {empty}
          </div>
        )}
      </div>
    </section>
  );
};
const SpecRow = ({ index, text }: { index: number; text: string }) => (
  <div className="grid grid-cols-[24px_1fr] gap-2 border-t border-ui-line py-3">
    <span className="text-xs font-mono text-ui-accent">{String(index).padStart(2, '0')}</span>
    <span className="text-sm text-ui-body leading-6">{text}</span>
  </div>
);
const Mini = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-lg bg-ui-inset border border-ui-line p-2">
    <div className="text-[11px] uppercase text-ui-muted">{label}</div>
    <div className="text-xs text-ui-muted mt-1 break-words">{value}</div>
  </div>
);
