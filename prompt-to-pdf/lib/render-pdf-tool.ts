import { tool } from "ai";
import { z } from "zod";
import { convertHtml } from "./revecto";

/** What `render_pdf` gives back: the PDF as base64 with its size, or the API's error text. */
export type RenderPdfOutput = { filename: string; pdf_base64: string; bytes: number } | { filename: string; error: string };

const UNAVAILABLE = "Tool result unavailable";

/**
 * The text the model sees for a `render_pdf` result, never the PDF itself. `output` is the object
 * `execute` returned, or the JSON string the chat client sends back for it on later turns.
 */
export function modelSummary(output: unknown): string {
  let result: unknown = output;
  if (typeof output === "string") {
    try {
      result = JSON.parse(output);
    } catch {
      return UNAVAILABLE;
    }
  }
  if (result === null || typeof result !== "object") return UNAVAILABLE;
  const { filename, bytes, error } = result as Record<string, unknown>;
  if (typeof error === "string") return error;
  if (typeof filename === "string" && typeof bytes === "number") return `Saved ${filename} (${Math.round((bytes / 1024) * 10) / 10} KB)`;
  return UNAVAILABLE;
}

export const renderPdfTool = tool({
  description: "Render a complete HTML document with inline CSS to a PDF file.",
  inputSchema: z.object({
    html: z.string().describe("A complete HTML document with inline CSS."),
    filename: z.string().describe("A short file name ending in .pdf."),
  }),
  execute: async ({ html, filename }): Promise<RenderPdfOutput> => {
    const result = await convertHtml(html, "forme");
    if (!result.ok) return { filename, error: result.body.error };
    return { filename, pdf_base64: Buffer.from(result.pdf).toString("base64"), bytes: result.pdf.byteLength };
  },
  toModelOutput: ({ output }) => ({ type: "text", value: modelSummary(output) }),
});

export const tools = { render_pdf: renderPdfTool };
