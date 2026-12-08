# Revecto examples

[Revecto](https://revecto.dev) is an API that turns HTML and saved templates into PDFs.

Each folder is a small app you can run locally with your own API keys. Each one matches a demo on [demo.revecto.dev](https://demo.revecto.dev).

| Folder | Demo | Stack | API endpoint |
|---|---|---|---|
| [`prompt-to-pdf/`](prompt-to-pdf/) | [Prompt to PDF](https://demo.revecto.dev/openui-chat/) | Next.js App Router, AI SDK, OpenUI chat | `POST /v1/convert` |
| [`template-gallery/`](template-gallery/) | [Template gallery](https://demo.revecto.dev/templates/) | Vite + React, Express API | `POST /v1/render` |
| [`template-editor/`](template-editor/) | [Template editor](https://demo.revecto.dev/editor/) | Vite + React, Hono on Cloudflare Workers | `POST /v1/convert` |

## Prerequisites

- Node.js 22.13 or later (22.x, 24.x or 26+) and npm.
- A Revecto API key.
- An Anthropic API key, for `prompt-to-pdf` only.

## API keys

- **Revecto:** sign in at [app.revecto.dev](https://app.revecto.dev) and create a key under [API Keys](https://app.revecto.dev/keys).
- **Anthropic:** create a key at [console.anthropic.com](https://console.anthropic.com).

Keys stay on the server side of each example; the browser never sees them.

## Run an example

Each folder is self-contained:

```sh
cd <folder>
cp .env.example .env    # template-editor: cp .dev.vars.example .dev.vars
```

Fill in the keys in that file, then:

```sh
npm install
npm run dev
```

The folder's README has the details.

## License

[MIT](LICENSE)
