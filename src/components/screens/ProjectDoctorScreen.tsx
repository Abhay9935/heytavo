import '../../styles/workspace-tools.css';
import { ProjectPulse } from '../playbook/ProjectPulse';
import { projectTests } from '../../project/projectEvidence';
import React, { useMemo } from 'react';
import {
  ArrowUpRight,
  Activity,
  Accessibility,
  Boxes,
  Database,
  Gauge,
  Rocket,
  Server,
  ShieldCheck,
  TestTube2,
  Workflow,
} from 'lucide-react';
import type { Project, ScreenId } from '../../types/blueprint';
import { useAuth } from '../../firebase/authContext';
import { readRepositoryReport } from '../../utils/repositoryStorage';
import { deploymentStatusKey, qaStatusKey, readStatusMap } from '../../utils/projectIntelligence';

type Dimension = {
  name: string;
  score: number | null;
  screen: ScreenId;
  icon: any;
  evidence: string[];
  display?: string;
};
const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);
const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

export const ProjectDoctorScreen: React.FC<{ project: Project; onNavigate: (screen: ScreenId) => void }> = ({
  project,
  onNavigate,
}) => {
  const { user } = useAuth();
  const report = readRepositoryReport(user?.uid, project.id);
  const qa = user?.uid ? readStatusMap<'todo' | 'passed' | 'failed'>(qaStatusKey(user.uid, project.id)) : {};
  const deploy = user?.uid ? readStatusMap<boolean>(deploymentStatusKey(user.uid, project.id)) : {};
  const dimensions = useMemo<Dimension[]>(() => {
    const bp = project.blueprint;
    const routeChecks = [
      bp.pages.length > 0,
      bp.pages.every((p) => Boolean(p.purpose && p.userGoal)),
      bp.frontend.componentTree.length > 0,
      Boolean(bp.backend.backendFramework),
      bp.database.tables.length > 0,
      Boolean(bp.authentication || project.needsLogin === false),
    ];
    const frontendChecks = [
      Boolean(bp.frontend.recommendedFramework),
      bp.frontend.componentTree.length > 0,
      bp.frontend.folderStructure.length >= 4,
      bp.frontend.starterHooks.length > 0,
      Boolean(bp.frontend.stateManagementTool),
    ];
    const backendChecks = [
      Boolean(bp.backend.backendFramework),
      bp.backend.endpoints.length > 0,
      bp.backend.businessLogicServices.length > 0,
      bp.backend.endpoints.every((e) => e.commonErrors.length > 0),
      bp.backend.endpoints.every((e) => Boolean(e.responsePayload)),
    ];
    const dbChecks = [
      Boolean(bp.database.databaseEngine),
      bp.database.tables.length > 0,
      bp.database.tables.every((t) => t.fields.length >= 3),
      Boolean(bp.database.sqlSchemaPreview),
      project.needsLogin === false ||
        bp.database.tables.some((t) => t.fields.some((f) => f.name === 'ownerId' || f.name === 'uid')),
    ];
    const serious = (report?.findings || []).filter(
      (f: any) => f.severity === 'Critical' || f.severity === 'High',
    ).length;
    const securityBase = pct(
      [
        bp.security.length >= 5,
        serious === 0,
        project.needsLogin === false || bp.security.some((r) => r.category === 'Authentication'),
        !project.needsAI || bp.security.some((r) => r.category === 'Environment Variables'),
      ].filter(Boolean).length,
      4,
    );
    const tests = projectTests(project);
    const qaValues = tests.map(test => qa[test.id]);
    const passed = qaValues.filter((v) => v === 'passed').length;
    const failed = qaValues.filter((v) => v === 'failed').length;
    const testingScore = passed + failed > 0
      ? pct(passed, tests.length)
      : null;
    const deploymentTotal = bp.deployment.preLaunchChecklist.length;
    const deploymentDone = bp.deployment.preLaunchChecklist.filter((_, i) => deploy[i] === true).length;
    const dimensions: Dimension[] = [
      {
        name: 'Architecture',
        score: pct(routeChecks.filter(Boolean).length, routeChecks.length),
        screen: 'architecture_spec',
        icon: Workflow,
        evidence: [
          `${bp.pages.length} routes specified`,
          `${bp.database.tables.length} data entities`,
          `${bp.backend.endpoints.length} API contracts`,
        ],
      },
      {
        name: 'Frontend',
        score: pct(frontendChecks.filter(Boolean).length, frontendChecks.length),
        screen: 'frontend_planner',
        icon: Boxes,
        evidence: [
          `${bp.frontend.componentTree.length} top-level component nodes`,
          `${bp.frontend.starterHooks.length} starter hooks`,
          `State: ${bp.frontend.stateManagementTool || 'not specified'}`,
        ],
      },
      {
        name: 'Backend',
        score: pct(backendChecks.filter(Boolean).length, backendChecks.length),
        screen: 'backend_planner',
        icon: Server,
        evidence: [
          `${bp.backend.endpoints.length} APIs`,
          `${bp.backend.businessLogicServices.length} business services`,
          `Auth strategy: ${bp.backend.authStrategy || 'not specified'}`,
        ],
      },
      {
        name: 'Database',
        score: pct(dbChecks.filter(Boolean).length, dbChecks.length),
        screen: 'database_planner',
        icon: Database,
        evidence: [
          `${bp.database.tables.length} entities`,
          `${bp.database.relationships.length} relationships`,
          `Schema preview ${bp.database.sqlSchemaPreview ? 'present' : 'missing'}`,
        ],
      },
      {
        name: 'Build Guidance',
        score: null,
        display: bp.buildGuidance?.phases?.length ? 'PLAN' : '—',
        screen: 'build_guide',
        icon: Workflow,
        evidence: [
          bp.buildGuidance?.phases?.length
            ? `${bp.buildGuidance.phases.length} guided phases generated`
            : 'Build guidance is missing',
          bp.buildGuidance?.phases?.length
            ? `${bp.buildGuidance.phases.flatMap((phase) => phase.steps).length} project-specific guided steps`
            : 'Generate/refresh project guidance',
          'Planning evidence only — generated prompts do not prove implementation or verification',
        ],
      },
      {
        name: 'Security',
        score: clamp(
          report?.scores?.security != null
            ? securityBase * 0.6 + Number(report.scores.security) * 0.4
            : securityBase,
        ),
        screen: 'security',
        icon: ShieldCheck,
        evidence: [
          `${bp.security.length} documented controls`,
          `${serious} critical/high repository findings`,
          report ? `Repository security ${report.scores.security}/100` : 'No repository evidence yet',
        ],
      },
      {
        name: 'Testing',
        score: testingScore,
        screen: 'testing',
        icon: TestTube2,
        evidence: [`${tests.length} documented scenarios`, `${passed} passed`, `${failed} failed`],
      },
      {
        name: 'Accessibility',
        score:
          report?.scores?.accessibility != null
            ? Number(report.scores.accessibility)
            : bp.uiux.accessibilityChecklist.length
              ? clamp(bp.uiux.accessibilityChecklist.length * 12)
              : null,
        screen: 'uiux_planner',
        icon: Accessibility,
        evidence: [
          `${bp.uiux.accessibilityChecklist.length} accessibility requirements`,
          report
            ? `Repository accessibility ${report.scores.accessibility}/100`
            : 'No repository accessibility evidence',
        ],
      },
      {
        name: 'Performance',
        score: report?.scores?.performance != null ? Number(report.scores.performance) : null,
        screen: 'repository_health',
        icon: Gauge,
        evidence: [report ? 'Based on latest static repository scan' : 'Not enough evidence yet'],
      },
      {
        name: 'Deployment',
        score: deploymentTotal ? clamp(pct(deploymentDone, deploymentTotal)) : null,
        screen: 'deployment',
        icon: Rocket,
        evidence: [
          `${deploymentDone}/${deploymentTotal} launch gates verified`,
          report
            ? `Repository deployment readiness ${report.scores.deploymentReadiness}/100`
            : 'No repository deployment evidence',
        ],
      },
      {
        name: 'Repository Health',
        score: report?.scores?.overall != null ? Number(report.scores.overall) : null,
        screen: 'repository_health',
        icon: Activity,
        evidence: [
          report
            ? `${report.findings?.length || 0} findings in latest scan`
            : 'Repository has not been scanned',
        ],
      },
    ];
    return dimensions;
  }, [project, report, qa, deploy]);
  const scored = dimensions.filter((d): d is Dimension & { score: number } => d.score != null);
  const overall = scored.length ? Math.round(scored.reduce((s, d) => s + d.score, 0) / scored.length) : null;
  const groups = {
    'All areas': dimensions,
    'Below 80': scored.filter((d) => d.score < 80).sort((a, b) => a.score - b.score),
    Unscored: dimensions.filter((d) => d.score === null),
  };
  const priority = groups['Below 80'][0] ?? groups.Unscored[0];
  const [filter, setFilter] = React.useState<keyof typeof groups>('All areas');
  return (
    <div className="workspace-tool">
      <header className="tool-heading">
        <div>
          <span className="tool-tag">
            <Activity size={17} />
            Project health
          </span>
          <h1>Project Doctor</h1>
          <p>
            See where to focus next. Scores reflect blueprint coverage, recorded tests, deployment checks and
            available repository scans. They can’t guarantee production readiness.
          </p>
        </div>
        <div className="tool-score">
          <strong style={{ '--score': (overall ?? 0) + '%' } as React.CSSProperties}>{overall ?? '—'}</strong>
          <span>
            Coverage score
            <small>
              {scored.length} of {dimensions.length} areas scored
            </small>
          </span>
        </div>
      </header>
      {priority && <section className="border-l-2 border-ui-accent pl-4">
        <h2 className="font-semibold">{priority.score === null ? 'Missing evidence' : 'Lowest coverage'} · {priority.name}</h2>
        <p className="my-2 text-sm text-ui-body">{priority.evidence[0]}</p>
        <button className="tool-button" onClick={() => onNavigate(priority.screen)}>Review {priority.name}</button>
      </section>}
      <ProjectPulse project={project} view="doctor" />
      <div className="tool-actions">
        <div className="tool-options" role="group" aria-label="Filter project checks">
          {(Object.keys(groups) as (keyof typeof groups)[]).map((label) => (
            <button key={label} aria-pressed={filter === label} onClick={() => setFilter(label)}>
              {label}
              <span className="tool-count">{groups[label].length}</span>
            </button>
          ))}
        </div>
      </div>
      <section className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {groups[filter].map(({ name, score, screen, icon: Icon, evidence, display }) => (
          <article key={name} className="tool-card flex flex-col">
            <div className="flex items-center gap-2">
              <Icon size={18} className="text-ui-accent shrink-0" />
              <h2 className="font-bold">{name}</h2>
              <strong className="ml-auto text-lg">{display ?? score ?? '—'}</strong>
            </div>
            <div className="h-1.5 bg-ui-line rounded-full mt-4 overflow-hidden">
              {score != null && (
                <div
                  className={`h-full ${score >= 80 ? 'bg-ui-success' : score >= 50 ? 'bg-ui-accent' : 'bg-ui-warning'}`}
                  style={{ width: score + '%' }}
                />
              )}
            </div>
            {display && <p className="text-xs text-ui-accent-secondary mt-3">Planning evidence only</p>}
            <ul className="mt-4 space-y-1.5 text-ui-muted text-sm mb-5">
              {evidence.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
            <button
              onClick={() => onNavigate(screen)}
              className="mt-auto flex items-center gap-2 text-sm text-ui-accent hover:underline"
              aria-label={'Open ' + name}
            >
              {display ? 'Open guidance' : score === null ? 'Gather evidence' : 'Review area'}{' '}
              <ArrowUpRight size={15} />
            </button>
          </article>
        ))}
        {filter === 'Below 80' && !groups['Below 80'].length && (
          <p className="text-ui-muted">No scores below 80.</p>
        )}
      </section>
    </div>
  );
};
