import { tool } from "ai";
import { z } from "zod";
import { kilobytes, parseRenderPdfOutput, type RenderPdfOutput } from "./render-pdf-output";
import { convertHtml } from "./revecto";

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
  // The model gets a one-line summary, never the PDF. On later turns `output` is the JSON string the chat client sends back.
  toModelOutput: ({ output }) => {
    const result = parseRenderPdfOutput(output);
    if (!result) return { type: "text", value: "Tool result unavailable" };
    return { type: "text", value: "error" in result ? result.error : `Saved ${result.filename} (${kilobytes(result.bytes)})` };
  },
});

export const tools = { render_pdf: renderPdfTool };
