export type Engine = "forme" | "chromium";

/** The error body Revecto answers with. */
export interface RevectoError {
  error: string;
  code?: string;
}

/** The PDF bytes, or the API's error with its HTTP status. */
export type RevectoResult = { ok: true; pdf: Uint8Array } | { ok: false; status: number; body: RevectoError };

const DEFAULT_API_URL = "https://api.eu.revecto.dev";

async function errorBody(response: Response): Promise<RevectoError> {
  const body: unknown = await response.json().catch(() => null);
  if (body && typeof body === "object" && "error" in body && typeof body.error === "string") {
    const code = "code" in body && typeof body.code === "string" ? body.code : undefined;
    return code ? { error: body.error, code } : { error: body.error };
  }
  return { error: `Revecto answered ${response.status}` };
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
    const reason = error instanceof Error ? error.message : String(error);
    return { ok: false, status: 502, body: { error: `Could not reach Revecto: ${reason}` } };
  }
  if (!response.ok) return { ok: false, status: response.status, body: await errorBody(response) };
  return { ok: true, pdf: new Uint8Array(await response.arrayBuffer()) };
}
