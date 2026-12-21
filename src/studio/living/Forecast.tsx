import { useState } from 'react';
import type { Project } from '../../types/blueprint';
import type { DraftFile } from '../files';
import type { Result } from './Simulator';
import { forecast, type Inputs } from './model';

const fields: Record<keyof Inputs, string> = {
  users: 'Daily users',
  visits: 'Visits per user',
  actions: 'API calls per visit',
  hours: 'Active hours per day',
  peak: 'Spike multiplier',
  latency: 'Mean API latency (ms)',
  price: 'USD per million calls',
  transfer: 'KB per response',
  perGB: 'USD per GB sent',
  queries: 'Queries per API call',
  queryMs: 'Time per query (ms)',
  connections: 'Database connections',
};
const fmt = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 3 });
export function Forecast({
  project,
  files,
  result,
}: {
  project: Project;
  files: DraftFile[];
  result?: Result;
}) {
  const [values, set] = useState({
    users: '10000',
    visits: '2',
    actions: '5',
    hours: '10',
    peak: '5',
    latency: '250',
    price: '1',
    transfer: '20',
    perGB: '0.1',
    queries: '2',
    queryMs: '40',
    connections: '10',
  });
  const keys = Object.keys(fields) as (keyof Inputs)[];
  const bytes = files
    .filter((f) => ['index.html', 'styles.css', 'script.js'].includes(f.name))
    .reduce((n, f) => n + new TextEncoder().encode(f.content).length, 0);
  const estimate = forecast(
    Object.fromEntries(keys.map((k) => [k, values[k] === '' ? NaN : Number(values[k])])) as Inputs,
    bytes,
  );
  const current = result?.files === files ? result : undefined;
  const foreignKeys = project.blueprint.database.tables
    .flatMap((t) => t.fields.filter((f) => f.isForeign).map((f) => t.name + '.' + f.name))
    .slice(0, 5);
  return (
    <div className="ls-pair">
      <div className="ls-column">
        <h3>Future Simulator</h3>
        <p>
          Model a traffic spike with your own assumptions. Sample prices are editable. No load is sent to your
          servers.
        </p>
        <div className="ls-fields">
          {keys.map((k) => (
            <label key={k}>
              {fields[k]}
              <input
                type="number"
                min={k === 'peak' || k === 'connections' ? 1 : 0}
                step={k === 'connections' ? 1 : 'any'}
                value={values[k]}
                onChange={(e) => set({ ...values, [k]: e.target.value })}
              />
            </label>
          ))}
        </div>
      </div>
      <div className="ls-column">
        <h4>Measured locally</h4>
        <p>{fmt(bytes)} bytes of uncompressed draft source.</p>
        <p>
          {current
            ? current.nodes +
              ' DOM nodes · ' +
              current.load +
              ' ms to preview readiness, including a 90 ms settling delay.'
            : 'Run a simulation on this draft to measure preview readiness.'}
        </p>
        <h4>Projection · 30 days</h4>
        {estimate ? (
          <div className="ls-result" role="status">
            <strong>
              {estimate.cost.toLocaleString('en-US', { style: 'currency', currency: 'USD' })} estimated usage
            </strong>
            <p>
              {fmt(estimate.calls)} calls per day · {fmt(estimate.gb)} GB per month
            </p>
            <p>
              {fmt(estimate.mean)} average and {fmt(estimate.peak)} peak requests per second
            </p>
            <p>
              About {Math.ceil(estimate.concurrent)} simultaneous requests at peak. Check connection limits
              and queueing near that load.
            </p>
          </div>
        ) : (
          <p role="alert">
            Enter nonnegative values up to 10 million, active hours above zero up to 24 with a spike
            multiplier of at least 1 and a positive whole connection count.
          </p>
        )}
        <details>
          <summary>How the estimate works</summary>
          <p>
            Traffic equals visits times calls per visit, spread over active hours. Peak traffic times latency
            in seconds estimates simultaneous requests. Cost includes requests and outbound data with one
            uncached source download per visit. Storage, compute, AI tokens, free tiers and taxes are
            excluded.
          </p>
        </details>
        <h4>Database capacity at peak</h4>
        {estimate && (
          <div className="ls-column">
            <meter
              aria-label="Projected connection use"
              className="w-full"
              min={0}
              max={1}
              high={0.8}
              optimum={0}
              value={Math.min(1, estimate.utilization)}
            />
            <strong>
              {fmt(estimate.utilization * 100)}% projected demand · {fmt(estimate.demand)} of{' '}
              {values.connections} connections
            </strong>
            <p>
              {estimate.utilization >= 1
                ? 'Demand reaches the pool limit. Try fewer queries per call or shorter query times and compare.'
                : estimate.utilization >= 0.8
                  ? 'The model leaves little headroom for slower queries. Measure pool wait time.'
                  : 'The modeled peak fits the pool. Check actual query timings under load.'}
            </p>
            <small>
              Each query occupies a connection for the stated time. This estimate excludes idle transactions
              and other clients.
            </small>
          </div>
        )}
        <p>
          {foreignKeys.length
            ? 'Check indexes and query plans for joins on ' + foreignKeys.join(', ') + '.'
            : 'Collect real query timings and examine slow queries before adding indexes.'}{' '}
          The blueprint alone cannot prove a bottleneck.
        </p>
      </div>
    </div>
  );
}
