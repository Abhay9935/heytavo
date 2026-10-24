import { storage } from './browserStorage';
export type Severity='Critical'|'High'|'Medium'|'Low'|'Informational';
export type Finding={id:string;category:string;severity:Severity;title:string;path?:string;line?:number;problem:string;impact:string;recommendation:string;effort:string};
export type Report={repository:{owner:string;name:string;url:string;description?:string;defaultBranch:string;language?:string;stars:number;lastPush:string;fileCount:number;truncated:boolean};scores:{overall:number;security:number;codeQuality:number;performance:number;accessibility:number;testing:number;maintainability:number;seo:number;dependencies:number;deploymentReadiness:number};severityCounts:Record<Severity,number>;findings:Finding[];signals:{testFiles:number;workflowCount:number;dependencyCount:number;hasGitignore:boolean;hasReadme:boolean};limitations:string[]};

export const repositoryReportKey = (userId: string, projectId?: string) => projectId ? `devmentor_repository_report:${userId}:${projectId}` : `devmentor_repository_report:${userId}`;
export const repositoryUrlKey = (userId: string, projectId?: string) => projectId ? `devmentor_repository_url:${userId}:${projectId}` : `devmentor_repository_url:${userId}`;

export function readRepositoryReport(userId?: string | null, projectId?: string): Report | null {
  if (!userId) return null;
  try {
    const value: unknown = JSON.parse(storage.getItem(repositoryReportKey(userId, projectId)) || 'null');
    return isRepositoryReport(value) ? value : null;
  } catch {
    return null;
  }
}

export function readRepositoryUrl(userId?: string | null, projectId?: string): string {
  if (!userId) return '';
  return storage.getItem(repositoryUrlKey(userId, projectId)) || '';
}

export function saveRepositoryState(userId: string, repositoryUrl: string, report: unknown, projectId?: string): void {
  if (projectId) {
    storage.setItem(repositoryUrlKey(userId, projectId), repositoryUrl);
    storage.setItem(repositoryReportKey(userId, projectId), JSON.stringify(report));
  }
  // Keep the most recent scan available for global analytics/profile summaries.
  storage.setItem(repositoryUrlKey(userId), repositoryUrl);
  storage.setItem(repositoryReportKey(userId), JSON.stringify(report));
}

const record = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
export function isRepositoryReport(value: unknown): value is Report {
  const report = record(value), repo = record(report.repository), scores = record(report.scores), signals = record(report.signals), counts = record(report.severityCounts);
  if (!['owner','name','url','defaultBranch','lastPush'].every((key) => typeof repo[key] === 'string')) return false;
  if (!['overall','security','codeQuality','performance','accessibility','testing','maintainability','seo','dependencies','deploymentReadiness'].every((key) => typeof scores[key] === 'number' && Number.isFinite(scores[key]))) return false;
  if (!['Critical','High','Medium','Low','Informational'].every((key) => typeof counts[key] === 'number')) return false;
  if (!['testFiles','workflowCount','dependencyCount'].every((key) => typeof signals[key] === 'number')) return false;
  return Array.isArray(report.findings) && report.findings.every((value) => {
    const finding = record(value);
    return ['id','category','severity','title','problem','impact','recommendation','effort'].every((key) => typeof finding[key] === 'string');
  }) && Array.isArray(report.limitations) && report.limitations.every((item) => typeof item === 'string');
}
