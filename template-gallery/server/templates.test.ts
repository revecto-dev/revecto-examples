import { describe, expect, it } from "vitest";
import { TEMPLATES, invoiceData } from "./templates";

const invoiceSample = {
  invoice_number: "INV-2026-0042",
  issue_date: "October 1, 2026",
  due_date: "October 31, 2026",
  customer_name: "Jane Doe",
  customer_address: "2 Market Square, Anytown",
  items: [
    { description: "Website redesign", quantity: 1, unit_price: 2400 },
    { description: "Hosting, 12 months", quantity: 12, unit_price: 25 },
    { description: "Support hours", quantity: 6, unit_price: 90 },
  ],
  tax_rate: 20,
};

describe("invoiceData", () => {
  it("totals the sample invoice", () => {
    const data = invoiceData(invoiceSample);
    expect(data.subtotal).toBe("€3,240.00");
    expect(data.tax_rate).toBe("20%");
    expect(data.tax).toBe("€648.00");
    expect(data.total).toBe("€3,888.00");
    expect(data.items[1]).toEqual({ description: "Hosting, 12 months", quantity: "12", unit_price: "€25.00", amount: "€300.00" });
  });
});

describe("TEMPLATES.build", () => {
  it("builds the receipt total", () => {
    const built = TEMPLATES.receipt.build({
      store_name: "Corner Café",
      date: "December 5, 2026",
      items: [
        { name: "Flat white", quantity: 2, price: 3.5 },
        { name: "Croissant", quantity: 1, price: 2.8 },
      ],
      payment_method: "Card",
    });
    expect(built).toMatchObject({ data: { total: "€9.80" } });
  });

  it("builds the report bars", () => {
    const built = TEMPLATES.report.build({
      title: "Quarterly sales",
      period: "Q4 2026",
      rows: [
        { label: "Paris", value: 120000 },
        { label: "Berlin", value: 60000 },
      ],
    });
    expect(built).toMatchObject({
      data: {
        total: "180,000",
        rows: [
          { label: "Paris", value: "120,000", x: 30, y: 20, h: 200, cx: 60, vy: 14 },
          { label: "Berlin", value: "60,000", x: 125, y: 120, h: 100, cx: 155, vy: 114 },
        ],
      },
    });
  });

  it("names the first invalid field", () => {
    const items = [{ ...invoiceSample.items[0], quantity: 0 }];
    expect(TEMPLATES.invoice.build({ ...invoiceSample, items })).toEqual({ invalid: "items[0].quantity" });
  });

  it("refuses a price with more than two decimals", () => {
    const items = [{ ...invoiceSample.items[0], unit_price: 1.005 }];
    expect(TEMPLATES.invoice.build({ ...invoiceSample, items })).toEqual({ invalid: "items[0].unit_price" });
  });
});
