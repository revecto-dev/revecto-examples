export type Engine = "forme" | "chromium";

type RevectoResult = { ok: true; pdf: ArrayBuffer } | { ok: false; status: number; body: { error: string; code?: string } };

export interface RevectoEnv {
  REVECTO_API_KEY?: string;
  REVECTO_API_URL?: string;
}

const DEFAULT_API_URL = "https://api.eu.revecto.dev";

async function errorBody(response: Response) {
  const body = await response.json().catch(() => null);
  return typeof body?.error === "string" ? body : { error: `Revecto answered ${response.status}` };
}

/** Converts `html` to a PDF through `POST /v1/convert`. */
export async function convertHtml(env: RevectoEnv, html: string, engine: Engine): Promise<RevectoResult> {
  if (!env.REVECTO_API_KEY) return { ok: false, status: 500, body: { error: "Set REVECTO_API_KEY in .dev.vars" } };
  let response: Response;
  try {
    response = await fetch(`${env.REVECTO_API_URL || DEFAULT_API_URL}/v1/convert`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.REVECTO_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ html, engine }),
    });
  } catch (error) {
    return { ok: false, status: 502, body: { error: `Could not reach Revecto: ${(error as Error).message}` } };
  }
  if (!response.ok) return { ok: false, status: response.status, body: await errorBody(response) };
  return { ok: true, pdf: await response.arrayBuffer() };
}
