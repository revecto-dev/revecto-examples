export type Engine = "forme" | "chromium";

/** Render options the editor sends with `POST /v1/convert`. */
export interface ConvertOptions {
  paper_size?: "A4" | "A5" | "Letter" | "Legal";
  landscape?: boolean;
}

type RevectoResult = { ok: true; pdf: ArrayBuffer; renderMs: number | null } | { ok: false; status: number; body: { error: string; code?: string } };

export interface RevectoEnv {
  REVECTO_API_KEY?: string;
  REVECTO_API_URL?: string;
}

const DEFAULT_API_URL = "https://api.eu.revecto.dev";

async function errorBody(response: Response) {
  const body = await response.json().catch(() => null);
  return typeof body?.error === "string" ? body : { error: `Revecto answered ${response.status}` };
}

/** The API's `X-Render-Time-Ms` header as a number, or null when it is missing. */
function renderTime(response: Response) {
  const ms = Number(response.headers.get("X-Render-Time-Ms") ?? Number.NaN);
  return Number.isFinite(ms) ? ms : null;
}

/** Converts `html` to a PDF through `POST /v1/convert`. */
export async function convertHtml(env: RevectoEnv, html: string, engine: Engine, options?: ConvertOptions): Promise<RevectoResult> {
  if (!env.REVECTO_API_KEY) return { ok: false, status: 500, body: { error: "Set REVECTO_API_KEY in .dev.vars" } };
  let response: Response;
  try {
    response = await fetch(`${env.REVECTO_API_URL || DEFAULT_API_URL}/v1/convert`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.REVECTO_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ html, engine, ...(options && { options }) }),
    });
  } catch (error) {
    return { ok: false, status: 502, body: { error: `Could not reach Revecto: ${(error as Error).message}` } };
  }
  if (!response.ok) return { ok: false, status: response.status, body: await errorBody(response) };
  return { ok: true, pdf: await response.arrayBuffer(), renderMs: renderTime(response) };
}
