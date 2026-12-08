import { z } from "zod";
import { renderTemplate } from "./revecto";
import { TEMPLATES, TEMPLATE_NAMES, fieldPath } from "./templates";

const requestSchema = z.object({ template: z.enum(TEMPLATE_NAMES), fields: z.record(z.string(), z.unknown()) });

/** What `POST /api/render` answers: the PDF bytes, or a JSON error with its status. */
export type RenderResponse = { status: 200; pdf: Uint8Array } | { status: number; body: { error: string; code?: string } };

/** Validates `{ template, fields }`, builds the template's `data` and renders it through Revecto. */
export async function handleRender(input: unknown, env: Record<string, string | undefined>): Promise<RenderResponse> {
  const request = requestSchema.safeParse(input);
  if (!request.success) {
    return { status: 400, body: { error: `${fieldPath(request.error.issues[0]?.path ?? []) || "request"} is invalid.` } };
  }

  const template = TEMPLATES[request.data.template];
  const templateId = env[template.setting];
  if (!templateId) return { status: 400, body: { error: `Set ${template.setting} in .env` } };

  const built = template.build(request.data.fields);
  if ("invalid" in built) return { status: 400, body: { error: `${built.invalid} is invalid.` } };

  const result = await renderTemplate(templateId, built.data, template.engine, template.options);
  return result.ok ? { status: 200, pdf: result.pdf } : { status: result.status, body: result.body };
}
