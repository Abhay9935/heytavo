import '../../styles/workspace-tools.css';
import React, { useMemo, useState } from 'react';
import {
  FileCode2,
  Globe2,
  LockKeyhole,
  ShieldCheck,
  LayoutPanelTop,
  Database,
  MousePointer2,
  AlertTriangle,
  ArrowRight,
  CheckSquare2,
  Layers3,
} from 'lucide-react';
import { planningBlueprint } from '../../project/productPlan';
import type { Project, RoutePage } from '../../types/blueprint';

const typeStyle: Record<RoutePage['type'], string> = {
  public: 'text-ui-success border-ui-success/25 bg-ui-success-tint',
  protected: 'text-ui-accent-secondary border-ui-accent/25 bg-ui-accent-tint',
  admin: 'text-ui-warning border-ui-warning/25 bg-ui-warning-tint',
  modal: 'text-ui-accent border-ui-accent/25 bg-ui-accent-tint',
};
const typeIcon = (type: RoutePage['type']) =>
  type === 'public'
    ? Globe2
    : type === 'admin'
      ? ShieldCheck
      : type === 'modal'
        ? LayoutPanelTop
        : LockKeyhole;

export const PagesPlannerScreen: React.FC<{ project: Project }> = ({ project }) => {
  return <RouteInspector key={project.id} project={project} />;
};

function RouteInspector({ project }: { project: Project }) {
  const blueprint = useMemo(() => planningBlueprint(project), [project]);
  const pages = blueprint.pages;
  const [selectedId, setSelectedId] = useState(pages[0]?.id || '');
  const [filter, setFilter] = useState<RoutePage['type'] | 'all'>('all');
  const [query, setQuery] = useState('');
  const visible = pages.filter(page => (filter === 'all' || page.type === filter)
    && [page.name, page.path].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const active = visible.find((p) => p.id === selectedId) || visible[0];
  const groups = useMemo(
    () => ({
      public: pages.filter((p) => p.type === 'public'),
      protected: pages.filter((p) => p.type === 'protected'),
      admin: pages.filter((p) => p.type === 'admin'),
      modal: pages.filter((p) => p.type === 'modal'),
    }),
    [pages],
  );
  const spec = blueprint.productPlan?.pages.find(page => page.route === active?.path);
  // Older plans put layout guidance and accessibility checks in the wireframe array.
  const accessibility = new Set([...(spec?.accessibility || []), ...blueprint.uiux.accessibilityChecklist]);
  const layout = active?.wireframeHints?.filter(item => !accessibility.has(item)) ?? [];
  const acceptance = spec?.acceptanceCriteria.length ? spec.acceptanceCriteria : active
    ? [
        `Route ${active.path} renders without console/runtime errors.`,
        active.type === 'admin' || active.type === 'protected'
          ? 'Check access before requesting private data. Show an explanation when access is denied.'
          : 'Only information meant for this audience is visible.',
        `The primary user goal is obvious: ${active.userGoal}`,
        `Loading, empty, validation, success and failure states are visually distinct.`,
        `Every action has feedback and does not silently lose user input.`,
      ]
    : [];
  const pageStates = spec ? [
    'Loading — ' + spec.states.loading,
    'Empty — ' + spec.states.empty,
    'Success — ' + spec.states.success,
    'Failure — ' + spec.states.error,
    'Access — ' + spec.states.permission,
  ] : active
    ? [
        `Loading — show progress while required data is resolving.`,
        `Empty — explain why no data exists and provide the next useful action.`,
        `Ready — show only data/actions needed for ${active.name}.`,
        `Validation — keep entered values and point to the exact invalid field.`,
        `Failure — explain what failed, preserve recoverable input, and offer retry.`,
        active.type === 'protected' || active.type === 'admin'
          ? `Unauthorized — block content before fetching sensitive records.`
          : `Public abuse state — throttle unsafe repeated actions where relevant.`,
      ]
    : [];

  if (!pages.length)
    return (
      <div className="max-w-6xl mx-auto p-10 rounded-3xl border border-dashed border-ui-line bg-ui-inset text-center">
        <FileCode2 className="w-8 h-8 text-ui-muted mx-auto" />
        <h1 className="text-xl font-bold text-ui-ink mt-3">No routes in this blueprint</h1>
        <p className="text-xs text-ui-muted mt-2">
          Generate or update your project blueprint to see the route map.
        </p>
      </div>
    );

  return (
    <div className="workspace-tool route-planner">
      <header className="tool-heading">
        <div>
          <span className="tool-tag">
            <Layers3 size={17} />
            Route map
          </span>
          <h1>Required Pages</h1>
          <p>Review proposed routes in {project.title}, their audience and acceptance criteria.</p>
        </div>
      </header>
      <div className="tool-actions">
        <input type="search" className="tool-field" aria-label="Search pages" placeholder="Search pages or paths" value={query} onChange={event => setQuery(event.target.value)} />
        <div className="tool-options" role="group" aria-label="Filter routes by access">
          {(['all', 'public', 'protected', 'admin', 'modal'] as const).map((type) => (
            <button
              className="capitalize"
              key={type}
              aria-pressed={filter === type}
              disabled={type !== 'all' && groups[type].length === 0}
              onClick={() => setFilter(type)}
            >
              {type}
              <span className="tool-count">{type === 'all' ? pages.length : groups[type].length}</span>
            </button>
          ))}
        </div>
      </div>
      {!active && <p role="status">No matching routes. <button onClick={() => { setQuery(''); setFilter('all'); }}>Clear filters</button></p>}
      <div className="route-layout">
        <select
          aria-label="Selected route"
          className="tool-field min-w-0 truncate"
          disabled={!active} value={active?.id ?? ''}
          onChange={(event) => setSelectedId(event.target.value)}
        >
          {visible.map((page) => (
            <option key={page.id} value={page.id}>
              {page.name} · {page.path}
            </option>
          ))}
        </select>
        <nav
          aria-label="Project routes"
          className="route-list"
        >
          {visible.map((page) => {
            const Icon = typeIcon(page.type);
            return (
              <button
                key={page.id}
                onClick={() => setSelectedId(page.id)}
                aria-pressed={page === active}
                className={`w-full min-w-0 text-left rounded-lg border p-3 ${page === active ? 'border-ui-accent bg-ui-accent-tint' : 'border-ui-line bg-ui-panel hover:bg-ui-hover'}`}
              >
                <span className="flex items-center gap-2">
                  <Icon className="shrink-0 size-4 text-ui-accent" />
                  <span className="text-sm font-semibold truncate">{page.name}</span>
                </span>
                <code className="block mt-2 text-xs text-ui-muted truncate">{page.path}</code><span className="text-xs text-ui-muted">{page.type}</span>
              </button>
            );
          })}
        </nav>
        {active && (
          <section className="route-details" aria-label="Route details">
            <div className="space-y-4">
              <div className="rounded-xl border border-ui-line bg-ui-panel">
                <div className="route-title p-5 border-b border-ui-line">
                  <div>
                    <div className="text-xs uppercase tracking-wider text-ui-accent-secondary">
                      SELECTED ROUTE
                    </div>
                    <h2 className="text-xl font-bold text-ui-ink mt-1">{active.name}</h2>
                    <code className="text-[13px] text-ui-muted">{active.path}</code>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg border text-xs uppercase shrink-0 ${typeStyle[active.type]}`}
                  >
                    {active.type}
                  </span>
                </div>
                <div className="p-5 space-y-5">
                  <div className="tool-options" role="group" aria-label="Route sections">
                    {['Overview', 'Flow', 'Data', 'Checks'].map(label =>
                      <button key={label} onClick={() => document.getElementById('route-' + label)?.focus()}>{label}</button>)}
                  </div>
                  <h3 id="route-Overview" tabIndex={-1}>Overview</h3>
                  <Info title="Purpose" text={active.purpose} />
                  {active.userGoal !== active.purpose && <Info title="User goal" text={active.userGoal} />}
                  <Info title="Who uses it" text={active.whoUsesIt || 'Not specified in blueprint.'} />
                  <div>
                    <Label icon={LayoutPanelTop} text="Components" />
                    <div className="flex flex-wrap gap-2 mt-2">
                      {active.keyComponents?.length ? (
                        active.keyComponents.map((x) => (
                          <span
                            key={x}
                            className="px-2 py-1 rounded-lg border border-ui-line bg-ui-inset text-[13px] text-ui-body"
                          >
                            {x}
                          </span>
                        ))
                      ) : (
                        <Missing />
                      )}
                    </div>
                  </div>
                  {active.beginnerTrap && (
                    <div className="rounded-xl border border-ui-warning/25 bg-ui-warning-tint p-3 flex gap-2">
                      <AlertTriangle className="w-4 h-4 text-ui-warning shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-ui-warning">WHAT TO WATCH FOR</div>
                        <p className="text-[13px] text-ui-muted mt-1">{active.beginnerTrap}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <div id="route-Flow" tabIndex={-1} className="space-y-4">
                <SpecList icon={MousePointer2} title="User actions" items={active.actionsAvailable} />
                {spec?.buttons.map((action, index) => (
                  <SpecList key={index} icon={ArrowRight} title={action.label} items={[action.action, action.result]} />
                ))}
                <SpecList icon={LayoutPanelTop} title="Wireframe and layout" items={layout} />
                <SpecList icon={Layers3} title="Required UI states" items={pageStates} />
              </div>
              <div id="route-Data" tabIndex={-1} className="space-y-4">
                <SpecList icon={Database} title="Data required" items={active.dataNeeded} />
                {spec && <SpecList icon={Database} title="Writes" items={spec.dataWritten} />}
              </div>
              <div id="route-Checks" tabIndex={-1}>
                <SpecList icon={CheckSquare2} title="Acceptance criteria" items={[...acceptance, ...accessibility, ...(spec?.fields.map(field => "Validate " + field + " and show errors beside the field.") || [])]} />
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

const Label = ({ icon: Icon, text }: { icon: any; text: string }) => (
  <div className="flex items-center gap-2 text-[13px] uppercase tracking-wider text-ui-muted">
    <Icon className="w-3.5 h-3.5 text-ui-accent-secondary" />
    {text}
  </div>
);
const Info = ({ title, text }: { title: string; text?: string }) => (
  <div>
    <div className="text-xs uppercase tracking-wider text-ui-muted">{title}</div>
    <p className="text-sm text-ui-body mt-1 leading-6">{text || 'Not specified in blueprint.'}</p>
  </div>
);
const Missing = () => <span className="text-[13px] text-ui-muted">Not specified in blueprint.</span>;
const SpecList = ({ icon: Icon, title, items }: { icon: any; title: string; items?: string[] }) => (
  <div className="tool-card" data-sequence={Icon === ArrowRight}>
    <Label icon={Icon} text={title} />
    <div className="space-y-2 mt-3">
      {items?.length ? (
        items.map((x, i) => (
          <div key={`${x}-${i}`} className="border-t border-ui-line py-2.5 text-[13px] text-ui-muted">
            <span className="text-ui-accent-secondary mr-2">{String(i + 1).padStart(2, '0')}</span>
            {x}
          </div>
        ))
      ) : (
        <Missing />
      )}
    </div>
  </div>
);
