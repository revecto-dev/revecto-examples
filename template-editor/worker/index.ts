import { Hono } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { z } from "zod";
import { interpolate } from "./interpolate";
import { convertHtml, type Engine, type RevectoEnv } from "./revecto";

const MAX_HTML_BYTES = 100 * 1024;
const MAX_DATA_BYTES = 32 * 1024;
const FILL_LIMITS = { maxOutputLength: 512 * 1024, maxSteps: 250000 };
const FILL_ERRORS = {
  too_large: "The filled template is limited to 512 KB.",
  too_complex: "Filling the template takes more than 250,000 steps. Use fewer or smaller sections.",
};
const ENGINES = new Set<unknown>(["forme", "chromium"]);
const optionsSchema = z.strictObject({ paper_size: z.enum(["A4", "A5", "Letter", "Legal"]).optional(), landscape: z.boolean().optional() }).optional();

const byteLength = (text: string) => new TextEncoder().encode(text).length;
const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const app = new Hono<{ Bindings: RevectoEnv }>();

/** `POST /api/render { html, data, engine, options? }`: fills the HTML with the data and converts it to a PDF. */
app.post("/api/render", async (c) => {
  const body: unknown = await c.req.json().catch(() => null);
  if (!isPlainObject(body)) return c.json({ error: "The request body must be a JSON object." }, 400);

  const { html, data = {}, engine, options } = body;
  if (typeof html !== "string" || html.length === 0) return c.json({ error: "html is invalid." }, 400);
  if (byteLength(html) > MAX_HTML_BYTES) return c.json({ error: "HTML is limited to 100 KB." }, 400);
  if (!isPlainObject(data)) return c.json({ error: "data must be a JSON object." }, 400);
  if (byteLength(JSON.stringify(data)) > MAX_DATA_BYTES) return c.json({ error: "Data is limited to 32 KB." }, 400);
  if (!ENGINES.has(engine)) return c.json({ error: "engine must be forme or chromium." }, 400);
  const parsedOptions = optionsSchema.safeParse(options);
  if (!parsedOptions.success) return c.json({ error: "options is invalid." }, 400);

  const filled = interpolate(html, data, FILL_LIMITS);
  if (!filled.ok) {
    return c.json({ error: filled.kind === "invalid" ? `The template is invalid: ${filled.error}.` : FILL_ERRORS[filled.kind] }, 400);
  }

  const result = await convertHtml(c.env, filled.html, engine as Engine, parsedOptions.data);
  if (!result.ok) return c.json(result.body, result.status as ContentfulStatusCode);
  const headers: Record<string, string> = { "Content-Type": "application/pdf" };
  if (result.renderMs !== null) headers["X-Render-Time-Ms"] = String(result.renderMs);
  return c.body(result.pdf, 200, headers);
});

export default app;
