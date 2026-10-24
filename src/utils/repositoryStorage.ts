export const repositoryReportKey = (userId: string, projectId?: string) => projectId ? `devmentor_repository_report:${userId}:${projectId}` : `devmentor_repository_report:${userId}`;
export const repositoryUrlKey = (userId: string, projectId?: string) => projectId ? `devmentor_repository_url:${userId}:${projectId}` : `devmentor_repository_url:${userId}`;

export function readRepositoryReport(userId?: string | null, projectId?: string): any | null {
  if (!userId) return null;
  try {
    return JSON.parse(localStorage.getItem(repositoryReportKey(userId, projectId)) || 'null');
  } catch {
    return null;
  }
}

export function readRepositoryUrl(userId?: string | null, projectId?: string): string {
  if (!userId) return '';
  return localStorage.getItem(repositoryUrlKey(userId, projectId)) || '';
}

export function saveRepositoryState(userId: string, repositoryUrl: string, report: unknown, projectId?: string): void {
  if (projectId) {
    localStorage.setItem(repositoryUrlKey(userId, projectId), repositoryUrl);
    localStorage.setItem(repositoryReportKey(userId, projectId), JSON.stringify(report));
  }
  // Keep the most recent scan available for global analytics/profile summaries.
  localStorage.setItem(repositoryUrlKey(userId), repositoryUrl);
  localStorage.setItem(repositoryReportKey(userId), JSON.stringify(report));
}
