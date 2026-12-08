import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { convertHtml } from "./revecto";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("REVECTO_API_KEY", "rvk_test");
  vi.stubEnv("REVECTO_API_URL", "https://api.example.test");
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("convertHtml", () => {
  it("posts {engine, html} to /v1/convert with the API key", async () => {
    fetchMock.mockResolvedValue(new Response(new Uint8Array([37, 80, 68, 70]), { status: 200 }));

    const result = await convertHtml("<h1>Hi</h1>", "forme");

    expect(result).toEqual({ ok: true, pdf: new Uint8Array([37, 80, 68, 70]) });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.example.test/v1/convert");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toEqual({ Authorization: "Bearer rvk_test", "Content-Type": "application/json" });
    expect(JSON.parse(String(init?.body))).toEqual({ engine: "forme", html: "<h1>Hi</h1>" });
  });

  it("defaults to the EU API", async () => {
    vi.stubEnv("REVECTO_API_URL", "");
    fetchMock.mockResolvedValue(new Response(new Uint8Array([1]), { status: 200 }));
    await convertHtml("<p>x</p>");
    expect(fetchMock.mock.calls[0]![0]).toBe("https://api.eu.revecto.dev/v1/convert");
  });

  it("returns the API's error JSON with its status", async () => {
    fetchMock.mockResolvedValue(Response.json({ error: "Unsupported: flex-wrap", code: "unsupported_document" }, { status: 422 }));
    expect(await convertHtml("<p>x</p>")).toEqual({
      ok: false,
      status: 422,
      body: { error: "Unsupported: flex-wrap", code: "unsupported_document" },
    });
  });

  it("names the missing API key", async () => {
    vi.stubEnv("REVECTO_API_KEY", "");
    expect(await convertHtml("<p>x</p>")).toEqual({ ok: false, status: 500, body: { error: "Set REVECTO_API_KEY in .env" } });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
