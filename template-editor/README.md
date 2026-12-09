# Template editor

Edit an HTML template and its sample data, fill it with Mustache and convert it to a PDF with `POST /v1/convert`. It starts on an invoice template and offers the four gallery templates as starters, with Forme or Chromium as the engine.

Stack: Vite + React for the page, Hono on Cloudflare Workers for the API route. Live demo: [demo.revecto.dev/editor](https://demo.revecto.dev/editor/).

## Prerequisites

- Node.js 22.13 or later (22.x, 24.x or 26+) and npm.
- A Revecto account and API key: sign in at [app.revecto.dev](https://app.revecto.dev) and create a key under [API Keys](https://app.revecto.dev/keys).

No Cloudflare account is needed to run it locally.

## Setup

1. Copy the secrets file:

   ```sh
   cp .dev.vars.example .dev.vars
   ```

2. Set `REVECTO_API_KEY` in `.dev.vars`.

`REVECTO_API_URL` is set in [`wrangler.jsonc`](wrangler.jsonc) and defaults to `https://api.eu.revecto.dev`.

## Run

```sh
npm install
npm run dev
```

Open http://localhost:5173. Vite runs the page and the Worker together.

Pick a **Starter**, edit the **Template HTML** and **Sample data JSON** tabs, pick an engine and a paper size, then click **Render PDF** or press Cmd/Ctrl+Enter. With **Auto-render** on, it renders 1.5 s after your last edit. The invoice shows a sample PDF until the first render.

## The API call

The call to Revecto lives in [`worker/revecto.ts`](worker/revecto.ts). The API key stays in the Worker; the browser only talks to `/api/render`.

[`worker/index.ts`](worker/index.ts) checks the request and fills the template with [`worker/interpolate.ts`](worker/interpolate.ts): `{{name}}` is HTML-escaped, `{{{name}}}` is inserted raw, `{{#items}}…{{/items}}` repeats over a list, and partials render as nothing. It refuses HTML over 100 KB, data over 32 KB, and a fill over 512 KB of output or 250,000 steps. Optional `options` (`paper_size`: `A4`, `A5`, `Letter` or `Legal`; `landscape`) are passed through.

The filled HTML is then sent as-is. As `curl`:

```sh
curl https://api.eu.revecto.dev/v1/convert \
  -H "Authorization: Bearer $REVECTO_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "engine": "forme",
    "html": "<h1>Invoice INV-2026-0042</h1><p>Total: €3,888.00</p>"
  }' \
  --fail-with-body \
  -o invoice.pdf
```

## Deploy (optional)

```sh
npm run build
npx wrangler deploy
npx wrangler secret put REVECTO_API_KEY
```

`npm run build` writes the page to `dist/client` and the Worker with its output config to `dist/`; `wrangler deploy` uses that output config. `wrangler secret put` stores the key and deploys a new version with it.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Vite with the Worker, with reload |
| `npm run build` | Builds the page and the Worker into `dist/` |
| `npm run preview` | Serves the build locally |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Vitest |
