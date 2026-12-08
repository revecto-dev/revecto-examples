import { z } from "zod";
import type { Engine } from "./revecto";

const NOTES = "<p><strong>Payment terms:</strong> 30 days. Thank you for your business.</p>";
const MONEY_EPSILON = 1e-6;

const eurFormat = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" });
const groupedFormat = new Intl.NumberFormat("en-US");

const eur = (cents: number) => eurFormat.format(cents / 100);
const toCents = (value: number) => Math.round(value * 100);
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

const text = (max: number) => z.string().trim().min(1).max(max);
const integer = (min: number, max: number) => z.number().int().min(min).max(max);
const money = (max: number) =>
  z
    .number()
    .min(0)
    .max(max)
    .refine((value) => Math.abs(value * 100 - toCents(value)) <= MONEY_EPSILON);

const invoiceFields = z.object({
  invoice_number: text(30),
  issue_date: text(30),
  due_date: text(30),
  customer_name: text(80),
  customer_address: text(120),
  items: z
    .array(z.object({ description: text(80), quantity: integer(1, 999), unit_price: money(100000) }))
    .min(1)
    .max(5),
  tax_rate: integer(0, 50),
});

const receiptFields = z.object({
  store_name: text(60),
  date: text(30),
  items: z
    .array(z.object({ name: text(60), quantity: integer(1, 99), price: money(10000) }))
    .min(1)
    .max(5),
  payment_method: z.enum(["Card", "Cash"]),
});

const certificateFields = z.object({ recipient: text(60), title: text(80), date: text(30), issuer: text(60) });

const reportFields = z.object({
  title: text(80),
  period: text(40),
  rows: z
    .array(z.object({ label: text(30), value: integer(0, 1000000) }))
    .min(1)
    .max(6),
});

/** The invoice's `data`: amounts formatted in euros, with subtotal, tax and total. */
export function invoiceData(fields: z.infer<typeof invoiceFields>) {
  const items = fields.items.map((item) => {
    const unitCents = toCents(item.unit_price);
    const amountCents = item.quantity * unitCents;
    return {
      item: { ...item, quantity: String(item.quantity), unit_price: eur(unitCents), amount: eur(amountCents) },
      amountCents,
    };
  });
  const subtotal = sum(items.map(({ amountCents }) => amountCents));
  const tax = Math.round((subtotal * fields.tax_rate) / 100);
  return {
    ...fields,
    items: items.map(({ item }) => item),
    subtotal: eur(subtotal),
    tax_rate: `${fields.tax_rate}%`,
    tax: eur(tax),
    total: eur(subtotal + tax),
    notes: NOTES,
  };
}

/** The receipt's `data`: each line's amount and the total, in euros. */
export function receiptData(fields: z.infer<typeof receiptFields>) {
  const items = fields.items.map((item) => ({ item, amountCents: item.quantity * toCents(item.price) }));
  return {
    ...fields,
    items: items.map(({ item, amountCents }) => ({ ...item, quantity: String(item.quantity), amount: eur(amountCents) })),
    total: eur(sum(items.map(({ amountCents }) => amountCents))),
  };
}

/** The report's `data`: each row's bar in a 600 × 260 viewBox (bars 60 wide, 95 apart, up to 200 tall on a baseline at y 220). */
export function reportData(fields: z.infer<typeof reportFields>) {
  const max = Math.max(...fields.rows.map(({ value }) => value)) || 1;
  const rows = fields.rows.map(({ label, value }, i) => {
    const x = 30 + i * 95;
    const h = Math.round((200 * value) / max);
    const y = 220 - h;
    return { label, value: groupedFormat.format(value), x, y, h, cx: x + 30, vy: y - 6 };
  });
  return { ...fields, rows, total: groupedFormat.format(sum(fields.rows.map(({ value }) => value))) };
}

export const TEMPLATE_NAMES = ["invoice", "receipt", "certificate", "report"] as const;
export type TemplateName = (typeof TEMPLATE_NAMES)[number];

interface TemplateSpec<Schema extends z.ZodType> {
  engine: Engine;
  options?: Record<string, unknown>;
  setting: string;
  fields: Schema;
  data: (fields: z.infer<Schema>) => Record<string, unknown>;
}

/** A template's settings with `build`, which checks its fields and gives its `data` or the path of the first invalid field. */
export interface Template {
  engine: Engine;
  options?: Record<string, unknown>;
  setting: string;
  build: (fields: unknown) => { data: Record<string, unknown> } | { invalid: string };
}

const spec = <Schema extends z.ZodType>({ fields, data, ...settings }: TemplateSpec<Schema>): Template => ({
  ...settings,
  build(input) {
    const parsed = fields.safeParse(input);
    return parsed.success ? { data: data(parsed.data) } : { invalid: fieldPath(parsed.error.issues[0]?.path ?? []) };
  },
});

/** Each template: its engine, render options, the env variable holding its id, its fields and how its `data` is built. */
export const TEMPLATES: Record<TemplateName, Template> = {
  invoice: spec({ engine: "forme", setting: "TEMPLATE_INVOICE_ID", fields: invoiceFields, data: invoiceData }),
  receipt: spec({
    engine: "forme",
    options: { paper_size: "A5" },
    setting: "TEMPLATE_RECEIPT_ID",
    fields: receiptFields,
    data: receiptData,
  }),
  certificate: spec({
    engine: "chromium",
    options: { landscape: true },
    setting: "TEMPLATE_CERTIFICATE_ID",
    fields: certificateFields,
    data: (fields) => fields,
  }),
  report: spec({ engine: "chromium", setting: "TEMPLATE_REPORT_ID", fields: reportFields, data: reportData }),
};


/** A zod issue path as `items[0].quantity`. */
export function fieldPath(path: readonly PropertyKey[]): string {
  return path.reduce<string>((out, key) => (typeof key === "number" ? `${out}[${key}]` : out ? `${out}.${String(key)}` : String(key)), "");
}
