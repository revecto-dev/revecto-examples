import { describe, expect, it } from "vitest";
import { apiCallCommand } from "./api-call";

describe("apiCallCommand", () => {
  it("posts the template id from its env variable with the engine, options and data", () => {
    const command = apiCallCommand("receipt", {
      setting: "TEMPLATE_RECEIPT_ID",
      engine: "forme",
      options: { paper_size: "A5" },
      data: { store_name: "Corner Café" },
    });
    expect(command).toBe(
      [
        "curl https://api.eu.revecto.dev/v1/render \\",
        '  -H "Authorization: Bearer $REVECTO_API_KEY" \\',
        '  -H "Content-Type: application/json" \\',
        `  -d '{`,
        `  "template_id": "'"$TEMPLATE_RECEIPT_ID"'",`,
        '  "engine": "forme",',
        '  "options": {',
        '    "paper_size": "A5"',
        "  },",
        '  "data": {',
        '    "store_name": "Corner Café"',
        "  }",
        "}' \\",
        "  --fail-with-body \\",
        "  -o receipt.pdf",
      ].join("\n"),
    );
  });

  it("escapes single quotes in the data", () => {
    const command = apiCallCommand("certificate", { setting: "TEMPLATE_CERTIFICATE_ID", engine: "chromium", data: { recipient: "Jane O'Hara" } });
    expect(command).toContain(`"recipient": "Jane O'\\''Hara"`);
    expect(command).not.toContain("options");
  });
});
