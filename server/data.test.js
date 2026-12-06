import test from 'node:test';
import assert from 'node:assert/strict';
import { filterRows, findWorseningService, normalizeRows, summarize } from './data.js';
import { readFileSync } from 'node:fs';

const source = JSON.parse(readFileSync(new URL('../data/service-usage.json', import.meta.url), 'utf8'));

test('normalizes service casing and merges duplicate daily rows without losing volume or credits', () => {
  const normalized = normalizeRows(source);
  const merged = normalized.rows.find((row) => row.date === '2026-10-19' && row.service === 'payments-api');
  assert.equal(new Set(normalized.rows.map((row) => row.service)).size, 8);
  assert.equal(merged.sourceRows, 2);
  assert.equal(merged.requests, 588035 + 95398);
  assert.equal(normalized.quality.mergedGroups, 2);
  assert.equal(normalized.quality.outputRows, 239);
  assert.ok(normalized.rows.some((row) => row.service === 'search' && row.cost_usd < 0));
});

test('keeps missing latency null and excludes it from the latency average', () => {
  const normalized = normalizeRows(source);
  const missing = normalized.rows.find((row) => row.date === '2026-10-05' && row.service === 'media-resize');
  assert.equal(missing.p95_ms, null);
  assert.equal(normalized.quality.missingLatencyRows, 2);
  const summary = summarize([missing, { ...missing, date: '2026-10-06', p95_ms: 200 }]);
  assert.equal(summary.averageP95Ms, 200);
});

test('filters case-insensitive search, service, and inclusive date range', () => {
  const rows = normalizeRows(source).rows;
  const result = filterRows(rows, { service: 'payments-api', from: '2026-10-19', to: '2026-10-19', q: 'south' });
  assert.equal(result.length, 1);
  assert.equal(result[0].sourceRows, 2);
});

test('finds a service whose error rate worsened in the latter half', () => {
  const rows = [
    { date: '2026-10-01', service: 'alpha', requests: 1000, errors: 1 },
    { date: '2026-10-02', service: 'alpha', requests: 1000, errors: 2 },
    { date: '2026-10-03', service: 'alpha', requests: 1000, errors: 40 },
    { date: '2026-10-04', service: 'alpha', requests: 1000, errors: 60 },
  ];
  assert.equal(findWorseningService(rows).service, 'alpha');
  assert.equal(findWorseningService(rows).recent, 5);
});
