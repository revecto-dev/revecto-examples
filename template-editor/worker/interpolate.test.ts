import { describe, expect, it } from "vitest";
import { interpolate } from "./interpolate";

const LIMITS = { maxOutputLength: 512 * 1024, maxSteps: 250000 };

describe("interpolate", () => {
  it("escapes {{x}}", () => {
    expect(interpolate("<p>{{name}}</p>", { name: "<b>Jane</b> & co" }, LIMITS)).toEqual({
      ok: true,
      html: "<p>&lt;b&gt;Jane&lt;&#x2F;b&gt; &amp; co</p>",
    });
  });

  it("keeps {{{x}}} raw", () => {
    expect(interpolate("<div>{{{notes}}}</div>", { notes: "<strong>30 days</strong>" }, LIMITS)).toEqual({
      ok: true,
      html: "<div><strong>30 days</strong></div>",
    });
  });

  it("repeats sections over lists", () => {
    const result = interpolate("{{#items}}<li>{{name}}</li>{{/items}}", { items: [{ name: "A" }, { name: "B" }] }, LIMITS);
    expect(result).toEqual({ ok: true, html: "<li>A</li><li>B</li>" });
  });

  it("renders partials as nothing", () => {
    expect(interpolate("<p>{{> header}}</p>", { header: "x" }, LIMITS)).toEqual({ ok: true, html: "<p></p>" });
  });

  it("reports a template error as invalid", () => {
    expect(interpolate("{{#open}}never closed", {}, LIMITS)).toMatchObject({ ok: false, kind: "invalid" });
  });

  it("stops when the output passes its limit", () => {
    const result = interpolate("{{#rows}}{{text}}{{/rows}}", { rows: Array.from({ length: 10 }, () => ({ text: "x".repeat(100) })) }, {
      maxOutputLength: 500,
      maxSteps: 250000,
    });
    expect(result).toMatchObject({ ok: false, kind: "too_large" });
  });

  it("stops when the token visits pass their limit", () => {
    const result = interpolate("{{#rows}}{{#rows}}{{/rows}}{{/rows}}", { rows: Array.from({ length: 1000 }, () => ({})) }, LIMITS);
    expect(result).toMatchObject({ ok: false, kind: "too_complex" });
  });
});
