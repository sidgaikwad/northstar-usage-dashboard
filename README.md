# Northstar Usage Operations Dashboard

A small, full stack dashboard for an operations lead reviewing thirty days of service usage. It includes a JSON API, service and date filters, search, daily request and net cost charts, service health, and an automatic reliability callout.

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
