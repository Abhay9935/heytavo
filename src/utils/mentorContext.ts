import type { Project } from '../types/blueprint';
import { storage } from './browserStorage';
import { readActivities } from './activityStore';
import { deploymentStatusKey, qaStatusKey } from './projectIntelligence';
import { readRepositoryReport } from './repositoryStorage';

export interface MentorProjectEvidence {
  source: 'client-cache';
  repository: null | {
    score: number;
    securityScore: number;
    testingScore: number;
    deploymentReadiness: number;
    findings: Array<{ severity: string; title: string; recommendation: string }>;
  };
  qa: { totalRecorded: number; passed: number; failed: number; todo: number; failedIds: string[] };
  deployment: { totalChecks: number; verified: number; pending: number };
  recentErrors: Array<{ title: string; detail: string; screen?: string; createdAt: string }>;
}

const readRecord = (key: string): Record<string, unknown> => {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(key) || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
};

/**
 * Build a bounded, non-secret evidence envelope for Mentor AI. This only uses
 * project-owned browser caches that are hydrated from Firestore or produced by
 * explicit user actions. The server labels this as potentially stale evidence
 * and must never treat it as live runtime verification.
 */
export function buildMentorProjectEvidence(project: Project, userId?: string | null): MentorProjectEvidence {
  if (!userId) {
    return {
      source: 'client-cache',
      repository: null,
      qa: { totalRecorded: 0, passed: 0, failed: 0, todo: 0, failedIds: [] },
      deployment: { totalChecks: 0, verified: 0, pending: 0 },
      recentErrors: [],
    };
  }

  const repository = readRepositoryReport(userId, project.id);
  const qa = readRecord(qaStatusKey(userId, project.id));
  const qaEntries = Object.entries(qa).filter(([, value]) => ['passed', 'failed', 'todo'].includes(String(value)));
  const passed = qaEntries.filter(([, value]) => value === 'passed').length;
  const failedIds = qaEntries.filter(([, value]) => value === 'failed').map(([id]) => id).slice(0, 12);
  const todo = qaEntries.filter(([, value]) => value === 'todo').length;

  const deployment = readRecord(deploymentStatusKey(userId, project.id));
  const deploymentEntries = Object.entries(deployment).filter((entry): entry is [string, boolean] => typeof entry[1] === 'boolean');
  const verified = deploymentEntries.filter(([, value]) => value).length;

  const recentErrors = readActivities(userId, project.id, 50)
    .filter((item) => item.type === 'error')
    .slice(0, 6)
    .map((item) => ({
      title: item.title.slice(0, 120),
      detail: (item.detail || '').slice(0, 500),
      screen: item.screen,
      createdAt: item.createdAt,
    }));

  return {
    source: 'client-cache',
    repository: repository ? {
      score: repository.scores.overall,
      securityScore: repository.scores.security,
      testingScore: repository.scores.testing,
      deploymentReadiness: repository.scores.deploymentReadiness,
      findings: repository.findings.slice(0, 8).map((finding) => ({
        severity: finding.severity,
        title: finding.title.slice(0, 180),
        recommendation: finding.recommendation.slice(0, 500),
      })),
    } : null,
    qa: {
      totalRecorded: qaEntries.length,
      passed,
      failed: failedIds.length,
      todo,
      failedIds,
    },
    deployment: {
      totalChecks: deploymentEntries.length,
      verified,
      pending: Math.max(0, deploymentEntries.length - verified),
    },
    recentErrors,
  };
}
