import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const fullMoney = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 }).format(n);
const pct = (n) => `${n.toFixed(2)}%`;

function Icon({ name, size = 18 }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></>,
    chart: <><path d="M4 19V5M4 19h17"/><path d="m7 15 4-4 3 2 6-7"/></>,
    pulse: <><path d="M3 12h4l3-8 4 16 3-8h4"/></>,
    dollar: <><path d="M12 2v20M17 5.5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4 4"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10"/></>,
    chevron: <path d="m9 18 6-6-6-6"/>,
    close: <><path d="m18 6-12 12M6 6l12 12"/></>,
    spark: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function Chart({ rows, metric }) {
  const values = useMemo(() => {
    const byDay = new Map();
    rows.forEach((row) => {
      const prev = byDay.get(row.date) ?? 0;
      byDay.set(row.date, prev + (metric === 'requests' ? row.requests : row.cost_usd));
    });
    return [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [rows, metric]);
  const width = 720, height = 220, pad = { t: 14, r: 8, b: 28, l: 8 };
  const numbers = values.map(([, value]) => value);
  const min = Math.min(0, ...numbers), max = Math.max(...numbers, 1);
  const x = (i) => pad.l + (i / Math.max(values.length - 1, 1)) * (width - pad.l - pad.r);
  const y = (v) => pad.t + ((max - v) / (max - min || 1)) * (height - pad.t - pad.b);
  const line = values.map(([, v], i) => `${i ? 'L' : 'M'} ${x(i)} ${y(v)}`).join(' ');
  const area = `${line} L ${x(values.length - 1) || pad.l} ${height - pad.b} L ${pad.l} ${height - pad.b} Z`;
  const tickIndexes = [0, Math.floor((values.length - 1) / 2), values.length - 1];
  return <div className="chart-wrap">
    <div className="chart-legend"><span className="legend-dot" />{metric === 'requests' ? 'Requests per day' : 'Net cost per day'}</div>
    <svg className="chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${metric === 'requests' ? 'Requests' : 'Net cost'} over time`}>
      {[0, .5, 1].map((step) => <line key={step} x1={0} x2={width} y1={pad.t + step * (height - pad.t - pad.b)} y2={pad.t + step * (height - pad.t - pad.b)} className="gridline" />)}
      {values.length > 1 && <><path d={area} className="chart-area"/><path d={line} className="chart-line"/></>}
      {values.length > 0 && <circle cx={x(values.length - 1)} cy={y(values.at(-1)[1])} r="4.5" className="chart-end"/>}
      {tickIndexes.map((i, n) => values[i] && <text key={`${i}-${n}`} x={x(i)} y={height - 4} textAnchor={n === 0 ? 'start' : n === tickIndexes.length - 1 ? 'end' : 'middle'} className="axis-label">{new Date(`${values[i][0]}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</text>)}
    </svg>
  </div>;
}

function App() {
  const [service, setService] = useState('all');
  const [from, setFrom] = useState('2026-10-01');
  const [to, setTo] = useState('2026-10-30');
  const [query, setQuery] = useState('');
  const [metric, setMetric] = useState('requests');
  const [rows, setRows] = useState([]);
  const [services, setServices] = useState([]);
  const [summary, setSummary] = useState(null);
  const [insight, setInsight] = useState(null);
  const [quality, setQuality] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => { fetch('/api/services').then((r) => r.json()).then(setServices).catch(() => setError('Could not load services.')); }, []);
  useEffect(() => {
    const params = new URLSearchParams({ service, from, to, q: query });
    let alive = true;
    setLoading(true);
    Promise.all(['/api/usage', '/api/summary', '/api/insight'].map((url) => fetch(`${url}?${params}`).then((r) => { if (!r.ok) throw new Error('Request failed'); return r.json(); })))
      .then(([usage, totals, callout]) => { if (!alive) return; setRows(usage.rows); setQuality(usage.quality); setSummary(totals); setInsight(callout); setError(''); })
      .catch(() => alive && setError('We couldn’t load the usage data. Check that the API is running.'))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [service, from, to, query]);

  const table = useMemo(() => {
    const groups = new Map();
    rows.forEach((row) => {
      const g = groups.get(row.service) ?? { service: row.service, region: row.region, requests: 0, errors: 0, cost: 0, latency: [], days: new Map() };
      g.requests += row.requests; g.errors += row.errors; g.cost += row.cost_usd;
      if (row.p95_ms != null) g.latency.push(row.p95_ms);
      g.days.set(row.date, (g.days.get(row.date) ?? 0) + row.requests);
      groups.set(row.service, g);
    });
    return [...groups.values()].map((g) => ({ ...g, errorRate: g.requests ? (g.errors / g.requests) * 100 : 0, avgLatency: g.latency.length ? g.latency.reduce((a, b) => a + b, 0) / g.latency.length : null })).sort((a, b) => b.errorRate - a.errorRate);
  }, [rows]);

  const reset = () => { setService('all'); setFrom('2026-10-01'); setTo('2026-10-30'); setQuery(''); };
  const activeFilters = service !== 'all' || from !== '2026-10-01' || to !== '2026-10-30' || query;

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Icon name="grid" size={17}/></div><span>northstar</span><span className="brand-dot">.</span></div>
      <div className="workspace"><div className="workspace-avatar">O</div><div><strong>Operations</strong><small>Workspace</small></div><span className="workspace-chevron">⌄</span></div>
      <div className="nav-label">WORKSPACE</div>
      <nav><a className="nav-item active"><Icon name="chart"/>Overview</a><a className="nav-item"><Icon name="grid"/>Services<span className="nav-count">{services.length}</span></a><a className="nav-item"><Icon name="pulse"/>Incidents</a></nav>
      <div className="sidebar-bottom"><div className="avatar">SK</div><div><strong>Siddharth</strong><small>Ops lead</small></div><button className="more-button" aria-label="Account options">···</button></div>
    </aside>

    <main className="main-content">
      <header className="topbar"><div className="breadcrumb">Workspace <Icon name="chevron" size={14}/> <span>Overview</span></div><div className="topbar-right"><span className="live-status"><i/> All systems operational</span><span className="top-separator"/><button className="icon-button" aria-label="Notifications"><span className="bell">♧</span><i className="notification-dot"/></button><div className="avatar small-avatar">SK</div></div></header>
      <div className="page-wrap">
        <section className="page-heading"><div><div className="eyebrow">FRIDAY, OCTOBER 30, 2026 <span className="eyebrow-line"/></div><h1>Usage overview</h1><p>A clear read on service health, volume, and spend.</p></div><button className="export-button" onClick={() => window.print()}><span>⇧</span> Export report</button></section>
        <section className="filter-row" aria-label="Dashboard filters">
          <label className="filter-control service-control"><span className="control-label">SERVICE</span><span className="select-wrap"><select value={service} onChange={(e) => setService(e.target.value)}><option value="all">All services</option>{services.map((item) => <option key={item} value={item}>{item}</option>)}</select><span className="select-arrow">⌄</span></span></label>
          <div className="filter-divider"/>
          <label className="filter-control date-control"><span className="control-label">FROM</span><span className="date-input"><Icon name="calendar" size={15}/><input aria-label="From date" type="date" value={from} onChange={(e) => setFrom(e.target.value)}/></span></label>
          <label className="filter-control date-control"><span className="control-label">TO</span><span className="date-input"><Icon name="calendar" size={15}/><input aria-label="To date" type="date" value={to} onChange={(e) => setTo(e.target.value)}/></span></label>
          <div className="filter-spacer"/>
          <label className="search-box"><Icon name="search" size={16}/><input aria-label="Search services or regions" placeholder="Search services or regions" value={query} onChange={(e) => setQuery(e.target.value)}/>{query && <button onClick={() => setQuery('')} aria-label="Clear search"><Icon name="close" size={14}/></button>}</label>
          {activeFilters && <button className="reset-button" onClick={reset}>Reset</button>}
        </section>

        {error && <div className="error-banner" role="alert">{error}</div>}
        {insight && <section className="insight-card"><div className="insight-icon"><Icon name="spark" size={18}/></div><div className="insight-copy"><strong>Worth a closer look</strong><span><b>{insight.service}</b> error rate rose from {pct(insight.earlier)} to {pct(insight.recent)} between the two halves of this date range.</span></div><div className="insight-change">+{insight.delta.toFixed(2)} pp <small>error rate</small></div><button className="insight-dismiss" aria-label="Dismiss insight" onClick={(e) => e.currentTarget.closest('.insight-card').remove()}><Icon name="close" size={16}/></button></section>}

        <section className="kpi-grid" aria-label="Key metrics">
          <article className="kpi-card"><div className="kpi-top"><span className="kpi-icon icon-blue"><Icon name="grid"/></span><span className="kpi-label">Total requests</span><span className="kpi-help" title="Sum of successful and failed requests in the selected period">i</span></div><div className="kpi-value">{loading ? '—' : compact.format(summary?.requests ?? 0)}</div><div className="kpi-foot"><span className="metric-period"><Icon name="calendar" size={13}/> Selected period</span><span className="metric-note">across {table.length} services</span></div><div className="kpi-accent accent-blue"/></article>
          <article className="kpi-card"><div className="kpi-top"><span className="kpi-icon icon-rose"><Icon name="pulse"/></span><span className="kpi-label">Error rate</span><span className="kpi-help" title="Errors divided by requests, weighted by volume">i</span></div><div className="kpi-value">{loading ? '—' : pct(summary?.errorRate ?? 0)}</div><div className="kpi-foot"><span className="metric-period">{compact.format(summary?.errors ?? 0)} errors</span><span className={`status-pill ${(summary?.errorRate ?? 0) < 0.5 ? 'status-good' : 'status-watch'}`}><i/>{(summary?.errorRate ?? 0) < 0.5 ? 'Healthy' : 'Watch'}</span></div><div className="kpi-accent accent-rose"/></article>
          <article className="kpi-card"><div className="kpi-top"><span className="kpi-icon icon-violet"><Icon name="dollar"/></span><span className="kpi-label">Net spend</span><span className="kpi-help" title="Net of any negative cost adjustments present in the source">i</span></div><div className="kpi-value">{loading ? '—' : money.format(summary?.costUsd ?? 0)}</div><div className="kpi-foot"><span className="metric-period">USD · net of credits</span><span className="metric-note">{fullMoney(summary?.costUsd ?? 0)}</span></div><div className="kpi-accent accent-violet"/></article>
        </section>

        <section className="chart-card"><div className="section-head"><div><h2>Activity over time</h2><p>Daily totals for the selected services</p></div><div className="segmented" role="group" aria-label="Chart metric"><button className={metric === 'requests' ? 'selected' : ''} onClick={() => setMetric('requests')}>Requests</button><button className={metric === 'cost' ? 'selected' : ''} onClick={() => setMetric('cost')}>Net cost</button></div></div>{loading ? <div className="chart-loading">Loading activity…</div> : rows.length ? <Chart rows={rows} metric={metric}/> : <div className="empty-chart">No usage in this date range. Try adjusting your filters.</div>}</section>

        <section className="services-section"><div className="section-head service-heading"><div><h2>Service health</h2><p>Reliability and cost by service</p></div><button className="view-all" onClick={reset}>View all services <Icon name="arrow" size={14}/></button></div>
          <div className="table-card"><div className="table-scroll"><table><thead><tr><th>SERVICE</th><th>REQUESTS</th><th>ERROR RATE</th><th>AVG. P95</th><th>NET COST</th><th aria-label="Open details"/></tr></thead><tbody>{table.map((item) => <tr key={item.service}><td><div className="service-name"><span className={`service-symbol symbol-${item.service.length % 5}`}>{item.service.slice(0,1).toUpperCase()}</span><span><b>{item.service}</b><small>{item.region}</small></span></div></td><td><span className="table-number">{compact.format(item.requests)}</span></td><td><span className={`rate-value ${item.errorRate > 0.5 ? 'rate-high' : ''}`}><i/>{pct(item.errorRate)}</span></td><td><span className="table-number">{item.avgLatency == null ? '—' : `${Math.round(item.avgLatency)} ms`}</span></td><td><span className="table-number">{fullMoney(item.cost)}</span></td><td><button className="row-more" aria-label={`Details for ${item.service}`} title={`Select ${item.service}`} onClick={() => setService(item.service)}><Icon name="chevron" size={16}/></button></td></tr>)}</tbody></table>{!table.length && !loading && <div className="empty-table">No services match these filters.</div>}</div><div className="table-footer"><span>Showing <b>{table.length}</b> of {services.length} services</span><span>Sorted by highest error rate <span className="sort-arrow">↓</span></span></div></div>
        </section>
        {quality && <div className="data-note"><Icon name="check" size={14}/><span>Data checks applied: service names normalized; {quality.mergedGroups} extra source rows merged across duplicate daily records; {quality.missingLatencyRows} missing latency values excluded from averages; negative spend retained as a credit.</span><button title="Why this matters" aria-label="Data handling details" className="kpi-help">i</button></div>}
        <footer className="page-footer"><span>Northstar Operations <span>·</span> Usage dashboard</span><span>Data through Oct 30, 2026</span></footer>
      </div>
    </main>
  </div>;
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);
