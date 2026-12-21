import { validFiles, type DraftFile } from '../files';

export type Version = { id: string; label: string; at: number; files: DraftFile[]; explanation: string };
export type Approve = (next: DraftFile[], label: string, explanation?: string) => boolean;

export function parseVersions(raw: string | null): Version[] {
  try {
    const data = JSON.parse(raw || '[]');
    if (Array.isArray(data))
      return data.filter(
        (v) =>
          v &&
          typeof v.id === 'string' &&
          typeof v.label === 'string' &&
          typeof v.explanation === 'string' &&
          Number.isFinite(v.at) &&
          validFiles(v.files),
      );
  } catch {}
  return [];
}

export function changedFiles(before: DraftFile[], after: DraftFile[]) {
  const a = new Map(before.map((f) => [f.name, f.content]));
  const b = new Map(after.map((f) => [f.name, f.content]));
  return [...new Set([...a.keys(), ...b.keys()])].filter((name) => a.get(name) !== b.get(name));
}

export function checkpoint(
  history: Version[],
  before: DraftFile[],
  next: DraftFile[],
  label: string,
  explanation = '',
) {
  const version = (files: DraftFile[], label: string, explanation: string): Version => ({
    id: crypto.randomUUID(),
    at: Date.now(),
    label,
    files,
    explanation,
  });
  const list = [...history];
  if (changedFiles(before, next).length && (!history.length || changedFiles(history[0].files, before).length))
    list.unshift(version(before, 'Before ' + label, 'The starting point for this change.'));
  list.unshift(version(next, label, explanation));
  // Independent of staging checkpoints. Bound the per-project browser footprint.
  while (list.length > 2 && (list.length > 20 || JSON.stringify(list).length > 1200000)) list.pop();
  return list;
}

export type Inputs = {
  users: number;
  visits: number;
  actions: number;
  hours: number;
  peak: number;
  latency: number;
  price: number;
  transfer: number;
  perGB: number;
  queries: number;
  queryMs: number;
  connections: number;
};

export function forecast(x: Inputs, bytes: number) {
  if (
    Object.values(x).some((n) => !Number.isFinite(n) || n < 0 || n > 10000000) ||
    !Number.isInteger(x.connections) ||
    x.connections < 1 ||
    x.hours <= 0 ||
    x.hours > 24 ||
    x.peak < 1 ||
    !Number.isFinite(bytes) ||
    bytes < 0
  )
    return null;
  const visits = x.users * x.visits;
  const calls = visits * x.actions;
  const mean = calls / (x.hours * 3600);
  const peak = mean * x.peak;
  const concurrent = (peak * x.latency) / 1000;
  // Estimate connection demand from the query arrival rate and hold time.
  const demand = (peak * x.queries * x.queryMs) / 1000;
  const utilization = demand / x.connections;
  if (![peak, concurrent, utilization].every(Number.isFinite)) return null;
  const gb = (30 * (bytes * visits + calls * x.transfer * 1000)) / 1e9;
  return {
    visits,
    calls,
    mean,
    peak,
    concurrent,
    demand,
    utilization,
    gb,
    cost: gb * x.perGB + (calls * 30 * x.price) / 1e6,
  };
}
