import { z } from "zod";

const renderPdfOutput = z.union([
  z.object({ filename: z.string(), pdf_base64: z.string(), bytes: z.number() }),
  z.object({ filename: z.string(), error: z.string() }),
]);

export type RenderPdfOutput = z.infer<typeof renderPdfOutput>;

/** Reads a `render_pdf` result, given as the object `execute` returned or as the JSON string the chat client carries. */
export function parseRenderPdfOutput(value: unknown): RenderPdfOutput | null {
  try {
    return renderPdfOutput.parse(typeof value === "string" ? JSON.parse(value) : value);
  } catch {
    return null;
  }
}

export const kilobytes = (bytes: number) => `${Math.round((bytes / 1024) * 10) / 10} KB`;
