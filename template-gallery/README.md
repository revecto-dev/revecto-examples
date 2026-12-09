# Template gallery

Fill a saved Revecto template from a form and render it as a PDF with `POST /v1/render`. Four templates: an invoice, an A5 receipt, a landscape certificate and a report with a chart.

Stack: Vite + React for the page, Express for the API route. Live demo: [demo.revecto.dev/templates](https://demo.revecto.dev/templates/).

## Prerequisites

- Node.js 22.13 or later (22.x, 24.x or 26+) and npm.
- A Revecto account and API key: sign in at [app.revecto.dev](https://app.revecto.dev) and create a key under [API Keys](https://app.revecto.dev/keys).

## Setup

1. Copy the env file:

   ```sh
   cp .env.example .env
   ```

2. Set `REVECTO_API_KEY` in `.env`.
3. Save the four templates in your account. In [app.revecto.dev](https://app.revecto.dev), for each file in [`templates/`](templates/):
   1. open Templates › **New template**;
   2. enter a Name;
   3. click **Create template**;
   4. replace the editor's HTML with the file's content;
   5. click **Publish v&lt;N&gt;**;
   6. copy the id from the editor URL `/templates/<id>` into `.env`: `TEMPLATE_INVOICE_ID`, `TEMPLATE_RECEIPT_ID`, `TEMPLATE_CERTIFICATE_ID` or `TEMPLATE_REPORT_ID`.

   A template whose id is not set answers `Set TEMPLATE_<NAME>_ID in .env`.

## Run

```sh
npm install
npm run dev
```

Open http://localhost:5173. Vite proxies `/api` to the Express server on port 8787.

To run the production build instead:

```sh
npm run build
npm start
```

Then open http://localhost:8787 (or the `PORT` set in `.env`).

## The API call

The call to Revecto lives in [`server/revecto.ts`](server/revecto.ts). The API key stays on the server; the browser only talks to `/api/render`.

[`server/templates.ts`](server/templates.ts) checks the form's fields and builds each template's `data`. After a render, **Show the API call** gives the same request as `curl`. The certificate's request, as `curl`:

```sh
curl https://api.eu.revecto.dev/v1/render \
  -H "Authorization: Bearer $REVECTO_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "template_id": "'"$TEMPLATE_CERTIFICATE_ID"'",
    "engine": "chromium",
    "options": { "landscape": true },
    "data": {
      "recipient": "Jane Doe",
      "title": "Advanced PDF Automation",
      "date": "December 5, 2026",
      "issuer": "Revecto Academy"
    }
  }' \
  --fail-with-body \
  -o certificate.pdf
```

| Template | Engine | Options |
|---|---|---|
| Invoice | `forme` | none |
| Receipt | `forme` | `{ "paper_size": "A5" }` |
| Certificate | `chromium` | `{ "landscape": true }` |
| Report | `chromium` | none |

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Vite and the Express server, with reload |
| `npm run build` | Builds the page into `dist/` |
| `npm start` | Serves `dist/` and the API on `PORT` (default 8787) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Vitest |
