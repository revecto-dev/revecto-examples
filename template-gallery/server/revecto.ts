const DEFAULT_API_URL = "https://api.eu.revecto.dev";

export type Engine = "forme" | "chromium";

/** The error body Revecto answers with. */
export interface RevectoError {
  error: string;
  code?: string;
}

/** The PDF bytes, or the API's error with its HTTP status. */
export type RevectoResult = { ok: true; pdf: Uint8Array } | { ok: false; status: number; body: RevectoError };

/** The API key from the environment; throws a message naming the variable when it is unset. */
export function revectoApiKey(): string {
  const key = process.env.REVECTO_API_KEY;
  if (!key) throw new Error("Set REVECTO_API_KEY in .env");
  return key;
}

async function errorBody(response: Response): Promise<RevectoError> {
  const body: unknown = await response.json().catch(() => null);
  if (body && typeof body === "object" && "error" in body && typeof body.error === "string") {
    const code = "code" in body && typeof body.code === "string" ? body.code : undefined;
    return code ? { error: body.error, code } : { error: body.error };
  }
  return { error: `Revecto answered ${response.status}` };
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
    const reason = error instanceof Error ? error.message : String(error);
    return { ok: false, status: 502, body: { error: `Could not reach Revecto: ${reason}` } };
  }
  if (!response.ok) return { ok: false, status: response.status, body: await errorBody(response) };
  return { ok: true, pdf: new Uint8Array(await response.arrayBuffer()) };
}
