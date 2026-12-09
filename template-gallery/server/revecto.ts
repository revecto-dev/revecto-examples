const DEFAULT_API_URL = "https://api.eu.revecto.dev";

export type Engine = "forme" | "chromium";

type RevectoResult = { ok: true; pdf: Uint8Array; renderMs: number | null } | { ok: false; status: number; body: { error: string; code?: string } };

/** The API key from the environment; throws a message naming the variable when it is unset. */
export function revectoApiKey(): string {
  const key = process.env.REVECTO_API_KEY;
  if (!key) throw new Error("Set REVECTO_API_KEY in .env");
  return key;
}

async function errorBody(response: Response) {
  const body = await response.json().catch(() => null);
  return typeof body?.error === "string" ? body : { error: `Revecto answered ${response.status}` };
}

/** The API's `X-Render-Time-Ms` header as a number, or null when it is missing. */
function renderTime(response: Response) {
  const ms = Number(response.headers.get("X-Render-Time-Ms") ?? Number.NaN);
  return Number.isFinite(ms) ? ms : null;
}

/** Renders a saved template with `data` through `POST /v1/render`. */
export async function renderTemplate(
  templateId: string,
  data: Record<string, unknown>,
  engine: Engine,
  options?: Record<string, unknown>,
): Promise<RevectoResult> {
  const apiUrl = process.env.REVECTO_API_URL || DEFAULT_API_URL;
  const apiKey = revectoApiKey();
  let response: Response;
  try {
    response = await fetch(`${apiUrl}/v1/render`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ template_id: templateId, data, engine, ...(options && { options }) }),
    });
  } catch (error) {
    return { ok: false, status: 502, body: { error: `Could not reach Revecto: ${(error as Error).message}` } };
  }
  if (!response.ok) return { ok: false, status: response.status, body: await errorBody(response) };
  return { ok: true, pdf: new Uint8Array(await response.arrayBuffer()), renderMs: renderTime(response) };
}
