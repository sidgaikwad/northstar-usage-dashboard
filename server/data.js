import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const defaultPath = path.join(here, '../data/service-usage.json');

export function normalizeRows(input) {
  const grouped = new Map();
  let missingLatencyRows = 0;

  for (const source of input) {
    const service = String(source.service ?? '').trim().toLowerCase();
    const key = `${source.date}|${service}`;
    if (source.p95_ms == null || !Number.isFinite(Number(source.p95_ms))) missingLatencyRows += 1;
    const row = grouped.get(key) ?? {
      date: source.date,
      service,
      region: source.region,
      requests: 0,
      errors: 0,
      p95_ms: null,
      cost_usd: 0,
      sourceRows: 0,
    };
    row.requests += Number(source.requests) || 0;
    row.errors += Number(source.errors) || 0;
    row.cost_usd += Number(source.cost_usd) || 0;
    if (source.p95_ms != null && Number.isFinite(Number(source.p95_ms))) {
      row.p95_ms = row.p95_ms == null ? Number(source.p95_ms) : Math.max(row.p95_ms, Number(source.p95_ms));
    }
    row.sourceRows += 1;
    grouped.set(key, row);
  }

  const rows = [...grouped.values()].sort((a, b) => a.date.localeCompare(b.date) || a.service.localeCompare(b.service));
  return {
    rows,
    quality: {
      inputRows: input.length,
      outputRows: rows.length,
      mergedGroups: input.length - rows.length,
      missingLatencyRows,
      creditRows: input.filter((row) => Number(row.cost_usd) < 0).length,
    },
  };
}

export function readUsage(filePath = process.env.USAGE_DATA_PATH ?? defaultPath) {
  return normalizeRows(JSON.parse(fs.readFileSync(filePath, 'utf8')));
}

export function filterRows(rows, { service = 'all', from = '', to = '', q = '' } = {}) {
  const query = q.trim().toLowerCase();
  return rows.filter((row) =>
    (service === 'all' || row.service === service.toLowerCase()) &&
    (!from || row.date >= from) && (!to || row.date <= to) &&
    (!query || row.service.includes(query) || row.region.toLowerCase().includes(query))
  );
}

export function summarize(rows) {
  const requests = rows.reduce((sum, row) => sum + row.requests, 0);
  const errors = rows.reduce((sum, row) => sum + row.errors, 0);
  const costs = rows.reduce((sum, row) => sum + row.cost_usd, 0);
  const latencies = rows.filter((row) => row.p95_ms != null).map((row) => row.p95_ms);
  return {
    requests,
    errors,
    errorRate: requests ? (errors / requests) * 100 : 0,
    costUsd: costs,
    averageP95Ms: latencies.length ? latencies.reduce((a, b) => a + b, 0) / latencies.length : null,
  };
}

export function findWorseningService(rows) {
  const days = [...new Set(rows.map((row) => row.date))].sort();
  if (days.length < 4) return null;
  const split = Math.floor(days.length / 2);
  const earlierDays = new Set(days.slice(0, split));
  const recentDays = new Set(days.slice(split));
  const services = [...new Set(rows.map((row) => row.service))];
  const rate = (service, selectedDays) => {
    const subset = rows.filter((row) => row.service === service && selectedDays.has(row.date));
    const totals = summarize(subset);
    return { value: totals.errorRate, requests: totals.requests };
  };
  const candidates = services.map((service) => {
    const earlier = rate(service, earlierDays);
    const recent = rate(service, recentDays);
    return { service, earlier: earlier.value, recent: recent.value, requests: recent.requests, delta: recent.value - earlier.value };
  }).filter((item) => item.requests > 0 && item.delta > 0.01).sort((a, b) => b.delta - a.delta);
  return candidates[0] ?? null;
}
