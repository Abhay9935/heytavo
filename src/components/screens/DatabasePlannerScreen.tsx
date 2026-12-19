import { planningBlueprint } from '../../project/productPlan';
import React, { useMemo, useState } from 'react';
import { Database, Table2, Link2, Network, FileCode2, Copy, Check, AlertTriangle, ListChecks, Search } from 'lucide-react';
import type { DbTable, Project } from '../../types/blueprint';
import { copyTextSafely } from '../../utils/copyText';

type View = 'model' | 'fields' | 'relations' | 'schema';

export const DatabasePlannerScreen: React.FC<{ project: Project }> = ({ project }) => {
  const db = planningBlueprint(project).database;
  const tables = db.tables || [];
  const relations = db.relationships || [];
  const [view, setView] = useState<View>('model');
  const [selectedId, setSelectedId] = useState(tables[0]?.id || '');
  const [copied, setCopied] = useState(false);
  const active: DbTable | undefined = tables.find((table) => table.id === selectedId) || tables[0];

  const stats = useMemo(() => {
    const fields = tables.reduce((sum, table) => sum + table.fields.length, 0);
    const primaryKeys = tables.reduce((sum, table) => sum + table.fields.filter((field) => field.isPrimary).length, 0);
    const foreignKeys = tables.reduce((sum, table) => sum + table.fields.filter((field) => field.isForeign).length, 0);
    return { fields, primaryKeys, foreignKeys };
  }, [tables]);

  const queryPlan = tables.flatMap((table) => {
    const foreign = table.fields.filter((field) => field.isForeign).map((field) => `${table.name}.${field.name}: index if used for ownership/relationship lookups`);
    const statusLike = table.fields.filter((field) => /status|category|created|updated|owner|user|project/i.test(field.name)).map((field) => `${table.name}.${field.name}: evaluate index if frequently filtered/sorted`);
    return [...foreign, ...statusLike];
  }).slice(0,12);
  const integrityChecks=['Every entity has a stable primary/document identifier','Owner/tenant fields are validated at the trusted boundary','Relationships define delete/update behavior to avoid orphaned records','Required fields are enforced in both validation and persistence rules','Timestamps are server-generated for audit-critical events','List queries are bounded/paginated instead of reading entire collections'];

  const copySchema = async () => {
    if (!db.sqlSchemaPreview) return;
    const ok = await copyTextSafely(db.sqlSchemaPreview);
    if (!ok) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  if (!tables.length) {
    return <EmptyState engine={db.databaseEngine} />;
  }

  return (
    <div className="max-w-7xl mx-auto pb-14 space-y-5">
      <header className="rounded-[32px] border border-ui-accent/25 ui-page-banner p-6 sm:p-8">
        <div className="grid lg:grid-cols-[1fr_auto] gap-6 items-end">
          <div>
            <div className="text-[10px] uppercase tracking-[.25em] text-ui-accent">DATA MODEL STUDIO</div>
            <h2 className="text-xl font-bold text-ui-ink mt-2">Database Schema</h2>
            <p className="text-xs text-ui-muted mt-3 max-w-3xl leading-6">Only persistence lives here: entities, fields, keys, relationships, sample records and schema output. Routes, UI components, AI tools and deployment steps are intentionally excluded.</p>
          </div>
          <div className="grid grid-cols-2 gap-2 min-w-[260px]">
            <Metric value={tables.length} label="entities" />
            <Metric value={stats.fields} label="fields" />
            <Metric value={relations.length} label="relations" />
            <Metric value={stats.foreignKeys} label="foreign keys" />
          </div>
        </div>
      </header>

      <section className="grid lg:grid-cols-[.72fr_1.28fr] gap-4">
        <div className="rounded-3xl border border-ui-accent/25 bg-blue-500/[.025] p-5">
          <div className="text-[9px] uppercase tracking-wider text-ui-accent">Storage engine</div>
          <div className="text-2xl font-bold text-ui-ink mt-2">{db.databaseEngine}</div>
          <p className="text-xs text-ui-muted mt-3 leading-6">{db.databaseRationale || 'No database rationale was included in the blueprint.'}</p>
        </div>
        <div className="rounded-3xl border border-ui-line bg-ui-inset p-5">
          <div className="text-[9px] uppercase tracking-wider text-ui-muted">Model topology</div>
          <div className="flex flex-wrap items-center gap-2 mt-4">
            {tables.map((table, index) => <React.Fragment key={table.id}>
              <button onClick={() => { setSelectedId(table.id); setView('fields'); }} className="px-4 py-3 rounded-2xl border border-ui-accent/25 bg-ui-accent-tint text-left">
                <div className="text-xs font-bold text-ui-ink">{table.name}</div>
                <div className="text-[9px] text-ui-muted mt-1">{table.fields.length} fields</div>
              </button>
              {index < tables.length - 1 && <span className="text-ui-muted">↔</span>}
            </React.Fragment>)}
          </div>
        </div>
      </section>

      <section className="grid lg:grid-cols-2 gap-4"><div className="rounded-3xl border border-ui-accent/25 bg-blue-500/[.025] p-5"><div className="flex items-center gap-2 text-xs font-bold text-ui-ink"><Search className="w-4 h-4 text-ui-accent"/> Query & indexing plan</div><div className="space-y-2 mt-4">{queryPlan.length?queryPlan.map(x=><div key={x} className="rounded-xl border border-ui-line bg-ui-inset p-3 text-[10px] text-ui-muted">{x}</div>):<Missing text="No obvious filter/relationship index candidates were detected from current fields."/>}</div></div><div className="rounded-3xl border border-ui-success/25 bg-emerald-500/[.025] p-5"><div className="flex items-center gap-2 text-xs font-bold text-ui-ink"><ListChecks className="w-4 h-4 text-ui-success"/> Data integrity checklist</div><div className="space-y-2 mt-4">{integrityChecks.map((x,i)=><div key={x} className="text-[10px] text-ui-muted"><span className="text-ui-success mr-2">{i+1}.</span>{x}</div>)}</div></div></section>
      <nav className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {([
          ['model', 'Entity Map', Network],
          ['fields', 'Field Inspector', Table2],
          ['relations', 'Relationships', Link2],
          ['schema', 'Schema Output', FileCode2],
        ] as const).map(([id, label, Icon]) => (
          <button key={id} onClick={() => setView(id)} className={`rounded-2xl border p-3 text-left ${view === id ? 'border-ui-accent/25 bg-ui-accent-tint' : 'border-ui-line bg-ui-inset'}`}>
            <Icon className="w-4 h-4 text-ui-accent" />
            <div className="text-[10px] font-semibold text-ui-ink mt-2">{label}</div>
          </button>
        ))}
      </nav>

      {view === 'model' && <section className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {tables.map((table) => (
          <button key={table.id} onClick={() => { setSelectedId(table.id); setView('fields'); }} className="rounded-3xl border border-ui-line bg-ui-inset overflow-hidden text-left hover:border-ui-accent/25">
            <div className="p-4 border-b border-ui-line flex items-center justify-between"><div className="flex items-center gap-2"><Database className="w-4 h-4 text-ui-accent"/><span className="text-sm font-bold text-ui-ink">{table.name}</span></div><span className="text-[9px] text-ui-muted">{table.fields.length} fields</span></div>
            <div className="p-4"><p className="text-[10px] text-ui-muted leading-5">{table.description}</p><div className="mt-4 flex gap-2 text-[9px]"><span className="px-2 py-1 rounded-lg border border-ui-warning/25 text-ui-warning">PK {table.fields.filter((f) => f.isPrimary).length}</span><span className="px-2 py-1 rounded-lg border border-ui-accent/25 text-ui-accent-secondary">FK {table.fields.filter((f) => f.isForeign).length}</span></div></div>
          </button>
        ))}
      </section>}

      {view === 'fields' && active && <section className="grid xl:grid-cols-[300px_1fr] gap-4">
        <aside className="rounded-3xl border border-ui-line bg-ui-inset p-3 space-y-2">{tables.map((table) => <button key={table.id} onClick={() => setSelectedId(table.id)} className={`w-full rounded-xl border p-3 text-left ${active.id === table.id ? 'border-ui-accent/25 bg-ui-accent-tint' : 'border-ui-line bg-ui-panel'}`}><div className="text-xs font-semibold text-ui-ink">{table.name}</div><div className="text-[9px] text-ui-muted mt-1">{table.fields.length} fields</div></button>)}</aside>
        <div className="rounded-3xl border border-ui-line bg-ui-panel overflow-hidden">
          <div className="p-5 border-b border-ui-line"><div className="text-[9px] uppercase text-ui-accent">Selected entity</div><h2 className="text-xl font-bold text-ui-ink mt-1">{active.name}</h2><p className="text-[10px] text-ui-muted mt-2">{active.description}</p></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-xs"><thead className="bg-ui-inset text-[9px] uppercase text-ui-muted"><tr><th className="p-3 text-left">Field</th><th className="p-3 text-left">Type</th><th className="p-3 text-left">Key</th><th className="p-3 text-left">Nullable</th><th className="p-3 text-left">Purpose</th></tr></thead><tbody className="divide-y divide-ui-line">{active.fields.map((field) => <tr key={field.name}><td className="p-3 font-mono text-ui-ink">{field.name}</td><td className="p-3 text-ui-accent">{field.type}</td><td className="p-3">{field.isPrimary ? <span className="text-ui-warning">PRIMARY</span> : field.isForeign ? <span className="text-ui-accent-secondary">FOREIGN</span> : <span className="text-ui-muted">—</span>}</td><td className="p-3 text-ui-muted">{field.isNullable ? 'Yes' : 'No'}</td><td className="p-3 text-ui-muted">{field.description}</td></tr>)}</tbody></table></div>
          <div className="p-5 border-t border-ui-line"><div className="text-[9px] uppercase text-ui-muted">Sample record</div><pre className="mt-3 rounded-2xl border border-ui-line bg-ui-inset p-4 text-[10px] text-ui-success overflow-x-auto">{JSON.stringify(active.sampleRow, null, 2)}</pre></div>
        </div>
      </section>}

      {view === 'relations' && <section className="rounded-3xl border border-ui-line bg-ui-inset p-5">
        <div className="flex items-center gap-2 text-sm font-bold text-ui-ink"><Link2 className="w-5 h-5 text-ui-accent-secondary"/> Relationship graph</div>
        <div className="grid md:grid-cols-2 gap-3 mt-5">{relations.length ? relations.map((rel, index) => <div key={`${rel.fromTable}-${rel.fromField}-${index}`} className="rounded-2xl border border-ui-accent/25 bg-cyan-500/[.025] p-4"><div className="text-[9px] uppercase text-ui-accent-secondary">{rel.type}</div><div className="mt-3 font-mono text-xs text-ui-ink">{rel.fromTable}.{rel.fromField}</div><div className="text-ui-muted my-2">↓</div><div className="font-mono text-xs text-ui-ink">{rel.toTable}.{rel.toField}</div></div>) : <Missing text="No relationships were specified in this data model."/>}</div>
      </section>}

      {view === 'schema' && <section className="rounded-3xl border border-ui-line bg-ui-inset p-5">
        <div className="flex items-center justify-between gap-3"><div><div className="text-[9px] uppercase text-ui-accent">Schema source</div><div className="text-sm font-bold text-ui-ink mt-1">Blueprint DDL / schema preview</div></div><button onClick={copySchema} disabled={!db.sqlSchemaPreview} className="px-3 py-2 rounded-xl border border-ui-accent/25 text-[10px] text-ui-accent flex items-center gap-2 disabled:opacity-40">{copied ? <Check className="w-3.5 h-3.5 text-ui-success"/> : <Copy className="w-3.5 h-3.5"/>}{copied ? 'Copied' : 'Copy schema'}</button></div>
        <pre className="mt-5 max-h-[560px] overflow-auto whitespace-pre-wrap text-[10px] leading-6 text-ui-body">{db.sqlSchemaPreview || 'No executable schema preview was provided for this database engine.'}</pre>
      </section>}
    </div>
  );
};

const Metric = ({ value, label }: { value: number; label: string }) => <div className="rounded-xl border border-ui-line bg-ui-inset p-3 text-center"><div className="text-lg font-bold text-ui-ink">{value}</div><div className="text-[8px] uppercase text-ui-muted">{label}</div></div>;
const Missing = ({ text }: { text: string }) => <div className="rounded-2xl border border-dashed border-ui-line p-6 text-[10px] text-ui-muted flex gap-2"><AlertTriangle className="w-4 h-4 shrink-0"/>{text}</div>;
const EmptyState = ({ engine }: { engine: string }) => <div className="max-w-4xl mx-auto py-16 px-4"><div className="rounded-[30px] border border-dashed border-ui-accent/25 bg-blue-500/[.025] p-10 text-center"><Database className="w-8 h-8 text-ui-accent mx-auto"/><h2 className="text-2xl font-bold text-ui-ink mt-4">No database entities defined</h2><p className="text-xs text-ui-muted mt-2">The blueprint selected {engine || 'a database'}, but it does not yet contain entity/table definitions. This workspace will not invent them.</p></div></div>;
