# Northstar Usage Operations Dashboard

A small, full stack dashboard for an operations lead reviewing thirty days of service usage. It includes a JSON API, service and date filters, search, daily request and net cost charts, service health, and an automatic reliability callout.

## Screenshots from the verification run

The captures below were taken from the running local app in headless Chrome after the API data loaded. The mobile capture also helped catch and fix small-screen text overflow in the top bar and reliability callout.

### Desktop · 1440 × 1500

![Desktop dashboard showing filters, insight, key metrics, trend, and service health](screenshots/dashboard-desktop.png)

### Filtered to reports · 1440 × 1500

![Dashboard filtered to reports, with one service in the table and matching summary metrics](screenshots/dashboard-filtered.png)

### Mobile · 390 × 1780

![Mobile dashboard showing the responsive layout and stacked key metrics](screenshots/dashboard-mobile.png)

## Verification results

- `npm test`: 4 passing checks for duplicate/case normalization, missing latency, filters, and worsening-service detection.
- `npm run build`: production bundle built successfully.
- Local API smoke check: `/api/health`, `/api/usage`, `/api/summary`, and `/api/insight` returned HTTP 200. The usage endpoint returned 239 normalized daily service groups from 241 source rows.
- Browser check in headless Chrome: all eight services rendered; selecting `reports` reduced the table to one service and the summary to 318.1K requests / 0.98% errors / $1,447.10 net cost; resetting restored all eight.
- Responsive check: desktop rendered at 1440 px wide; mobile rendered at 390 px with no document-level horizontal overflow. The mobile pass exposed clipped text in the top bar and insight, which was fixed before the final captures.

These checks cover the main data transformations and dashboard path, not every possible date, search, or filter combination. The worsening-service alert is a simple signal, not an incident detector.

## Run locally

Requires Node.js 20 or newer.

```sh
npm install
npm run dev
```

Open the local URL printed by Vite (usually <http://localhost:5173>). The API runs on port 3001. Run `npm test` for the data handling checks, or `npm run build` to create a production build; `npm start` serves that build and the API together.

## What the dashboard shows

- Request volume, weighted error rate, and net USD spend for the selected filters.
- Daily request or net cost trend.
- Service health sorted by error rate, with request volume, average observed p95, region, and cost.
- Search by service or region, service selection, and inclusive date range.
- An automatic callout when a service's error rate increases between the earlier and later halves of the selected date range.

## Why this design

The brief gives the operations lead about ten minutes each morning. The summary cards answer “how much traffic, how many errors, and what did it cost?” first. The trend provides context, while the service table is sorted by error rate so the most concerning service is easy to find. Service, date, and text filters narrow the view without leaving the page. The callout compares the two halves of the selected range to point toward a service worth checking; it is deliberately described as a signal rather than an incident verdict.

## Tech used

- React 19 and Vite 7 for the interactive page and production bundle.
- Express 5 on Node.js 20+ for the JSON API and production static hosting.
- Node's built-in test runner for data handling tests.
- Inline SVG for the trend chart and icons; no charting library is needed for this small dataset.

## Data cleanup

The supplied dataset is checked in at `data/service-usage.json` so the app runs without a separate download step. The source is the [take-home dataset](https://hiring.safeai.global/datasets/service-usage.json).

- Service names are trimmed and lowercased, so `Payments-API` and `payments-api` are one service.
- Rows with the same normalized service and date are merged. This catches both a repeated `payments-api` row on Oct 12 and the casing variant on Oct 19. Request counts, errors, and cost are summed, preserving all 241 source records across 239 daily service groups.
- A missing p95 remains missing and is left out of latency averages. It is never treated as zero.
- Negative cost is retained as a credit/adjustment and contributes to net spend.
- A p95 percentile cannot be correctly combined from already aggregated daily percentiles. When a normalized duplicate occurs, the dashboard uses the larger observed p95 as a conservative display value. A future data contract should provide the underlying latency distribution so this can be calculated precisely.

The service health table calculates its error rate from total errors divided by total requests, so higher-volume days carry the appropriate weight. The automated insight is a simple directional signal, not an incident detector or statistical forecast.

## One thing I would change

I would ask for a data contract with a stable service identifier, a definition for negative cost adjustments, and latency histograms or mergeable quantile sketches. That would remove the remaining ambiguity around identity, credits, and combined p95 values.

## API

- `GET /api/health`
- `GET /api/services`
- `GET /api/usage?service=all&from=2026-10-01&to=2026-10-30&q=`
- `GET /api/summary` with the same query filters
- `GET /api/insight` with the same query filters

## License

This project was prepared for the SafeAI take-home exercise. Dataset usage follows the terms attached to the provided dataset.
