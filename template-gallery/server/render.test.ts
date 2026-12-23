import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleRender } from "./render";

const fetchMock = vi.fn<typeof fetch>();

const certificate = { recipient: "Jane Doe", title: "Advanced PDF Automation", date: "December 5, 2026", issuer: "Revecto Academy" };

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("REVECTO_API_KEY", "rvk_test");
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("handleRender", () => {
  it("answers 400 naming the unset template id", async () => {
    const response = await handleRender({ template: "certificate", fields: certificate }, {});
    expect(response).toEqual({ status: 400, body: { error: "Set TEMPLATE_CERTIFICATE_ID in .env" } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("renders the certificate with its engine and options", async () => {
    vi.spyOn(Date, "now").mockReturnValueOnce(1000).mockReturnValueOnce(1412);
    fetchMock.mockResolvedValue(new Response(new Uint8Array([37, 80, 68, 70]), { status: 200 }));
    const response = await handleRender({ template: "certificate", fields: certificate }, { TEMPLATE_CERTIFICATE_ID: "tpl_cert" });
    expect(response).toEqual({ status: 200, pdf: new Uint8Array([37, 80, 68, 70]), renderMs: 412 });
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]?.body))).toEqual({
      template_id: "tpl_cert",
      data: certificate,
      engine: "chromium",
      options: { landscape: true },
    });
  });

  it("passes the API error through", async () => {
    fetchMock.mockResolvedValue(Response.json({ error: "invalid api key" }, { status: 401 }));
    const response = await handleRender({ template: "certificate", fields: certificate }, { TEMPLATE_CERTIFICATE_ID: "tpl_cert" });
    expect(response).toEqual({ status: 401, body: { error: "invalid api key" } });
  });

  it("refuses an unknown template", async () => {
    expect(await handleRender({ template: "menu", fields: {} }, {})).toEqual({ status: 400, body: { error: "template is invalid." } });
  });

  it("names the first invalid field", async () => {
    const response = await handleRender({ template: "certificate", fields: { ...certificate, issuer: " " } }, { TEMPLATE_CERTIFICATE_ID: "tpl_cert" });
    expect(response).toEqual({ status: 400, body: { error: "issuer is invalid." } });
  });
});
