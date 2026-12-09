type Engine = "forme" | "chromium";

type RevectoResult = { ok: true; pdf: Uint8Array } | { ok: false; status: number; body: { error: string; code?: string } };

const DEFAULT_API_URL = "https://api.eu.revecto.dev";

async function errorBody(response: Response) {
  const body = await response.json().catch(() => null);
  return typeof body?.error === "string" ? body : { error: `Revecto answered ${response.status}` };
}

/** Converts an HTML document to a PDF through `POST /v1/convert`. */
export async function convertHtml(html: string, engine: Engine = "forme"): Promise<RevectoResult> {
  const apiKey = process.env.REVECTO_API_KEY;
  if (!apiKey) return { ok: false, status: 500, body: { error: "Set REVECTO_API_KEY in .env" } };
  let response: Response;
  try {
    response = await fetch(`${process.env.REVECTO_API_URL || DEFAULT_API_URL}/v1/convert`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ engine, html }),
    });
  } catch (error) {
    return { ok: false, status: 502, body: { error: `Could not reach Revecto: ${(error as Error).message}` } };
  }
  if (!response.ok) return { ok: false, status: response.status, body: await errorBody(response) };
  return { ok: true, pdf: new Uint8Array(await response.arrayBuffer()) };
}
