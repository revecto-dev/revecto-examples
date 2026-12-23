import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "./index";

const fetchMock = vi.fn<typeof fetch>();
const ENV = { REVECTO_API_KEY: "rvk_test", REVECTO_API_URL: "https://api.example.test" };

const post = (body: unknown, env: Record<string, string> = ENV) =>
  app.request("/api/render", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }, env);

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("POST /api/render", () => {
  it("fills the HTML and posts {html, engine} to /v1/convert", async () => {
    fetchMock.mockResolvedValue(new Response(new Uint8Array([37, 80, 68, 70]), { status: 200 }));

    const response = await post({ html: "<h1>{{title}}</h1>", data: { title: "Q4 & more" }, engine: "forme" });

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([37, 80, 68, 70]));
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.example.test/v1/convert");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toEqual({ Authorization: "Bearer rvk_test", "Content-Type": "application/json" });
    expect(JSON.parse(String(init?.body))).toEqual({ html: "<h1>Q4 &amp; more</h1>", engine: "forme" });
  });

  it("passes the options through and sends the measured time", async () => {
    vi.spyOn(Date, "now").mockReturnValueOnce(1000).mockReturnValueOnce(1412);
    fetchMock.mockResolvedValue(new Response(new Uint8Array([1]), { status: 200 }));
    const response = await post({ html: "<p>x</p>", engine: "chromium", options: { paper_size: "A5", landscape: true } });
    expect(response.status).toBe(200);
    expect(response.headers.get("X-Render-Time-Ms")).toBe("412");
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]?.body))).toEqual({
      html: "<p>x</p>",
      engine: "chromium",
      options: { paper_size: "A5", landscape: true },
    });
  });

  it.each([{ paper_size: "A3" }, { landscape: "yes" }, { margin_top: "1in" }, "A4"])("refuses the options %j", async (options) => {
    const response = await post({ html: "<p>x</p>", engine: "forme", options });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "options is invalid." });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("defaults to the EU API", async () => {
    fetchMock.mockResolvedValue(new Response(new Uint8Array([1]), { status: 200 }));
    await post({ html: "<p>x</p>", engine: "chromium" }, { REVECTO_API_KEY: "rvk_test" });
    expect(fetchMock.mock.calls[0]![0]).toBe("https://api.eu.revecto.dev/v1/convert");
  });

  it("passes the API error through with its status", async () => {
    fetchMock.mockResolvedValue(Response.json({ error: "Forme cannot render this document", code: "unsupported_document" }, { status: 422 }));
    const response = await post({ html: "<p>x</p>", engine: "forme" });
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "Forme cannot render this document", code: "unsupported_document" });
  });

  it("refuses HTML over 100 KB", async () => {
    const response = await post({ html: "x".repeat(100 * 1024 + 1), engine: "forme" });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "HTML is limited to 100 KB." });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("accepts HTML of exactly 100 KB", async () => {
    fetchMock.mockResolvedValue(new Response(new Uint8Array([1]), { status: 200 }));
    const response = await post({ html: "x".repeat(100 * 1024), engine: "forme" });
    expect(response.status).toBe(200);
  });

  it("refuses data over 32 KB", async () => {
    const response = await post({ html: "<p>x</p>", data: { text: "x".repeat(32 * 1024) }, engine: "forme" });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Data is limited to 32 KB." });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses an unknown engine", async () => {
    const response = await post({ html: "<p>x</p>", engine: "webkit" });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "engine must be forme or chromium." });
  });

  it("answers 400 when the fill exceeds its budget", async () => {
    const rows = Array.from({ length: 1000 }, () => ({}));
    const response = await post({ html: "{{#rows}}{{#rows}}{{/rows}}{{/rows}}", data: { rows }, engine: "forme" });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Filling the template takes more than 250,000 steps. Use fewer or smaller sections." });
  });

  it("names the missing API key", async () => {
    const response = await post({ html: "<p>x</p>", engine: "forme" }, {});
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Set REVECTO_API_KEY in .dev.vars" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
