# Prompt to PDF

A chat that writes documents: describe one, or paste HTML, and Claude calls a `render_pdf` tool that converts the HTML to a PDF with `POST /v1/convert`. The PDF shows in the chat with a download button.

Stack: Next.js App Router, the AI SDK with the Anthropic provider, and the OpenUI chat. Live demo: [demo.revecto.dev/openui-chat](https://demo.revecto.dev/openui-chat/).

## Prerequisites

- Node.js 22.13 or later (22.x, 24.x or 26+) and npm.
- A Revecto API key: sign in at [app.revecto.dev](https://app.revecto.dev) and create a key under [API Keys](https://app.revecto.dev/keys).
- An Anthropic API key from [console.anthropic.com](https://console.anthropic.com).

## Setup

```sh
cp .env.example .env
```

| Variable | Value |
|---|---|
| `ANTHROPIC_API_KEY` | Your Anthropic key |
| `REVECTO_API_KEY` | Your Revecto key |
| `REVECTO_API_URL` | `https://api.eu.revecto.dev` |
| `ANTHROPIC_MODEL` | The Claude model, `claude-haiku-5-5` by default |

## Run

```sh
npm install
npm run dev
```

Open http://localhost:3000 and pick a starter, or describe a document.

## How it works

- [`app/api/chat/route.ts`](app/api/chat/route.ts) streams Claude's answer with `streamText`: at most 5 model calls per message, the `render_pdf` tool, and a system prompt built from the OpenUI component library by [`scripts/system-prompt.mjs`](scripts/system-prompt.mjs).
- [`lib/render-pdf-tool.ts`](lib/render-pdf-tool.ts) defines `render_pdf`. The chat gets the PDF as base64; the model only gets a one-line summary, so the PDF never fills its context.
- [`lib/render-pdf-output.ts`](lib/render-pdf-output.ts) is the tool result's zod schema, read by both the tool and the chat.
- [`lib/revecto.ts`](lib/revecto.ts) holds the call to Revecto. The API keys stay on the server.
- [`app/page.tsx`](app/page.tsx) is the chat, and [`app/pdf-artifact.tsx`](app/pdf-artifact.tsx) shows each PDF.

The Revecto call, as `curl`:

```sh
curl https://api.eu.revecto.dev/v1/convert \
  -H "Authorization: Bearer $REVECTO_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "engine": "forme",
    "html": "<!doctype html><html><body><h1>Hello</h1></body></html>"
  }' \
  --fail-with-body \
  -o document.pdf
```

The Forme engine accepts a subset of CSS and refuses a document outside it, listing what it does not support. The system prompt lists that subset for Claude, and the chat shows the refusal when it happens.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Next.js dev server on port 3000 |
| `npm run build` | Production build |
| `npm start` | Serves the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Vitest |

Each of `dev`, `build`, `typecheck`, `lint` and `test` first writes the system prompt to `lib/generated/system-prompt.ts`.
