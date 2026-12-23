import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderTemplate } from "./revecto";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("REVECTO_API_KEY", "rvk_test");
  vi.stubEnv("REVECTO_API_URL", "https://api.example.test");
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("renderTemplate", () => {
  it("posts the template id, data, engine and options to /v1/render", async () => {
    fetchMock.mockResolvedValue(new Response(new Uint8Array([37, 80, 68, 70]), { status: 200 }));

    const result = await renderTemplate("tpl_123", { name: "Jane" }, "forme", { paper_size: "A5" });

    expect(result).toEqual({ ok: true, pdf: new Uint8Array([37, 80, 68, 70]), renderMs: expect.any(Number) });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.example.test/v1/render");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toEqual({ Authorization: "Bearer rvk_test", "Content-Type": "application/json" });
    expect(JSON.parse(String(init?.body))).toEqual({
      template_id: "tpl_123",
      data: { name: "Jane" },
      engine: "forme",
      options: { paper_size: "A5" },
    });
  });

  it("measures the time from the request to the end of the PDF body", async () => {
    vi.spyOn(Date, "now").mockReturnValueOnce(1000).mockReturnValueOnce(1412);
    fetchMock.mockResolvedValue(new Response(new Uint8Array([1]), { status: 200 }));
    expect(await renderTemplate("tpl_123", {}, "forme")).toMatchObject({ ok: true, renderMs: 412 });
  });

  it("leaves options out when there are none", async () => {
    fetchMock.mockResolvedValue(new Response(new Uint8Array([1]), { status: 200 }));
    await renderTemplate("tpl_123", {}, "chromium");
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]?.body))).toEqual({ template_id: "tpl_123", data: {}, engine: "chromium" });
  });

  it("defaults to the EU API", async () => {
    vi.stubEnv("REVECTO_API_URL", "");
    fetchMock.mockResolvedValue(new Response(new Uint8Array([1]), { status: 200 }));
    await renderTemplate("tpl_123", {}, "forme");
    expect(fetchMock.mock.calls[0]![0]).toBe("https://api.eu.revecto.dev/v1/render");
  });

  it("returns the API's error JSON with its status", async () => {
    fetchMock.mockResolvedValue(Response.json({ error: "template not found", code: "not_found" }, { status: 404 }));
    expect(await renderTemplate("tpl_missing", {}, "forme")).toEqual({
      ok: false,
      status: 404,
      body: { error: "template not found", code: "not_found" },
    });
  });

  it("names the missing API key", async () => {
    vi.stubEnv("REVECTO_API_KEY", "");
    await expect(renderTemplate("tpl_123", {}, "forme")).rejects.toThrow("Set REVECTO_API_KEY in .env");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
