const RENDER_URL = "https://api.eu.revecto.dev/v1/render";
const TEMPLATE_ID = "__TEMPLATE_ID__";

interface RenderRequest {
  /** The env variable holding the template id, such as `TEMPLATE_INVOICE_ID`. */
  setting: string;
  engine: string;
  options?: Record<string, unknown>;
  data: Record<string, unknown>;
}

/**
 * The `curl` command that sends `request` to Revecto and saves the PDF as `<name>.pdf`. The body
 * sits in a single-quoted argument, so each `'` in it closes the quote, adds an escaped quote and
 * reopens it; the template id is spliced in the same way, from the env variable.
 */
export function apiCallCommand(name: string, { setting, engine, options, data }: RenderRequest) {
  const body = JSON.stringify({ template_id: TEMPLATE_ID, engine, ...(options && { options }), data }, null, 2)
    .replaceAll("'", "'\\''")
    .replace(`"${TEMPLATE_ID}"`, `"'"$${setting}"'"`);
  return [
    `curl ${RENDER_URL} \\`,
    `  -H "Authorization: Bearer $REVECTO_API_KEY" \\`,
    `  -H "Content-Type: application/json" \\`,
    `  -d '${body}' \\`,
    "  --fail-with-body \\",
    `  -o ${name}.pdf`,
  ].join("\n");
}
