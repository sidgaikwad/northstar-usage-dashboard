import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { filterRows, findWorseningService, readUsage, summarize } from './data.js';

const app = express();
const port = Number(process.env.PORT ?? 3001);
const here = path.dirname(fileURLToPath(import.meta.url));
const usage = readUsage();

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.get('/api/usage', (req, res) => res.json({ rows: filterRows(usage.rows, req.query), quality: usage.quality }));
app.get('/api/services', (_req, res) => res.json([...new Set(usage.rows.map((row) => row.service))].sort()));
app.get('/api/summary', (req, res) => res.json(summarize(filterRows(usage.rows, req.query))));
app.get('/api/insight', (req, res) => res.json(findWorseningService(filterRows(usage.rows, req.query))));

if (process.env.NODE_ENV === 'production') {
  const dist = path.join(here, '../dist');
  app.use(express.static(dist));
  app.get(/.*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.listen(port, '127.0.0.1', () => console.log(`Usage API listening on http://localhost:${port}`));
