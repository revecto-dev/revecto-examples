import { convertToModelMessages, type UIMessage } from "ai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderPdfTool, tools } from "./render-pdf-tool";

const PDF_BASE64 = Buffer.from("%PDF-1.7 a rendered document").toString("base64");
const output = { filename: "invoice.pdf", pdf_base64: PDF_BASE64, bytes: 2150 };

const toModelOutput = (value: unknown) =>
  renderPdfTool.toModelOutput!({ toolCallId: "call_1", input: { html: "<p>x</p>", filename: "invoice.pdf" }, output: value as never });

describe("render_pdf toModelOutput", () => {
  it("summarizes the object execute returns without the PDF", async () => {
    const result = await toModelOutput(output);
    expect(result).toEqual({ type: "text", value: "Saved invoice.pdf (2.1 KB)" });
    expect(JSON.stringify(result)).not.toContain(PDF_BASE64);
  });

  it("summarizes the JSON string replayed from history without the PDF", async () => {
    const result = await toModelOutput(JSON.stringify(output));
    expect(result).toEqual({ type: "text", value: "Saved invoice.pdf (2.1 KB)" });
    expect(JSON.stringify(result)).not.toContain(PDF_BASE64);
  });

  it("passes the error text", async () => {
    expect(await toModelOutput({ filename: "invoice.pdf", error: "Unsupported: flex-wrap" })).toEqual({ type: "text", value: "Unsupported: flex-wrap" });
  });

  it("answers a placeholder for a string that is not JSON", async () => {
    expect(await toModelOutput("not json")).toEqual({ type: "text", value: "Tool result unavailable" });
  });
});

describe("render_pdf execute", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("REVECTO_API_KEY", "rvk_test");
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("renders with Forme and returns the PDF as base64", async () => {
    fetchMock.mockResolvedValue(new Response(new Uint8Array([37, 80, 68, 70]), { status: 200 }));
    const result = await renderPdfTool.execute!({ html: "<p>x</p>", filename: "x.pdf" }, { toolCallId: "call_1", messages: [], context: {} as never });
    expect(result).toEqual({ filename: "x.pdf", pdf_base64: "JVBERg==", bytes: 4 });
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]?.body))).toEqual({ engine: "forme", html: "<p>x</p>" });
  });
});

describe("convertToModelMessages with the history the chat client sends", () => {
  it("keeps the PDF out of the model messages", async () => {
    const history: UIMessage[] = [
      { id: "u1", role: "user", parts: [{ type: "text", text: "Create an invoice PDF" }] },
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "dynamic-tool",
            toolName: "render_pdf",
            toolCallId: "call_1",
            state: "output-available",
            input: { html: "<p>Invoice</p>", filename: "invoice.pdf" },
            output: JSON.stringify(output),
          },
        ],
      },
      { id: "u2", role: "user", parts: [{ type: "text", text: "Thanks" }] },
    ];

    const messages = await convertToModelMessages(history, { tools });
    const serialized = JSON.stringify(messages);

    expect(serialized).not.toContain(PDF_BASE64);
    expect(serialized).toContain("Saved invoice.pdf (2.1 KB)");
  });
});
