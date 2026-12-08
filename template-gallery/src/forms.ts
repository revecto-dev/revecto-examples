export interface CellField {
  name: string;
  label: string;
  type: "text" | "number";
}

export type Field =
  | CellField
  | { name: string; label: string; type: "select"; options: string[] }
  | { name: string; label: string; type: "list"; min: number; max: number; fields: CellField[] };

export type ListField = Extract<Field, { type: "list" }>;
export type Row = Record<string, string>;
export type Values = Record<string, string | Row[]>;

export interface TemplateForm {
  id: "invoice" | "receipt" | "certificate" | "report";
  name: string;
  description: string;
  page: string;
  fields: Field[];
  sample: Values;
}

const text = (name: string, label: string): CellField => ({ name, label, type: "text" });
const number = (name: string, label: string): CellField => ({ name, label, type: "number" });

/** The gallery's templates: their form fields in order and the sample values the form starts with. */
export const TEMPLATES: TemplateForm[] = [
  {
    id: "invoice",
    page: "A4",
    name: "Invoice",
    description: "A one-page invoice with line items, tax and totals.",
    fields: [
      text("invoice_number", "Invoice number"),
      text("issue_date", "Issue date"),
      text("due_date", "Due date"),
      text("customer_name", "Customer name"),
      text("customer_address", "Customer address"),
      {
        name: "items",
        label: "Line items",
        type: "list",
        min: 1,
        max: 5,
        fields: [text("description", "Description"), number("quantity", "Quantity"), number("unit_price", "Unit price (€)")],
      },
      number("tax_rate", "Tax rate (%)"),
    ],
    sample: {
      invoice_number: "INV-2026-0042",
      issue_date: "October 1, 2026",
      due_date: "October 31, 2026",
      customer_name: "Jane Doe",
      customer_address: "2 Market Square, Anytown",
      items: [
        { description: "Website redesign", quantity: "1", unit_price: "2400" },
        { description: "Hosting, 12 months", quantity: "12", unit_price: "25" },
        { description: "Support hours", quantity: "6", unit_price: "90" },
      ],
      tax_rate: "20",
    },
  },
  {
    id: "receipt",
    page: "A5",
    name: "Receipt",
    description: "A short A5 receipt.",
    fields: [
      text("store_name", "Store name"),
      text("date", "Date"),
      {
        name: "items",
        label: "Items",
        type: "list",
        min: 1,
        max: 5,
        fields: [text("name", "Item"), number("quantity", "Quantity"), number("price", "Price (€)")],
      },
      { name: "payment_method", label: "Payment method", type: "select", options: ["Card", "Cash"] },
    ],
    sample: {
      store_name: "Corner Café",
      date: "December 5, 2026",
      items: [
        { name: "Flat white", quantity: "2", price: "3.5" },
        { name: "Croissant", quantity: "1", price: "2.8" },
      ],
      payment_method: "Card",
    },
  },
  {
    id: "certificate",
    page: "A4 landscape",
    name: "Certificate",
    description: "A landscape certificate with a Google Fonts typeface.",
    fields: [text("recipient", "Recipient"), text("title", "Course or title"), text("date", "Date"), text("issuer", "Issued by")],
    sample: {
      recipient: "Jane Doe",
      title: "Advanced PDF Automation",
      date: "December 5, 2026",
      issuer: "Revecto Academy",
    },
  },
  {
    id: "report",
    page: "A4",
    name: "Report with chart",
    description: "A one-page report with a bar chart and a table.",
    fields: [
      text("title", "Report title"),
      text("period", "Period"),
      { name: "rows", label: "Rows", type: "list", min: 1, max: 6, fields: [text("label", "Label"), number("value", "Value")] },
    ],
    sample: {
      title: "Quarterly sales",
      period: "Q4 2026",
      rows: [
        { label: "Paris", value: "120000" },
        { label: "Berlin", value: "95000" },
        { label: "Madrid", value: "70000" },
        { label: "Milan", value: "64000" },
      ],
    },
  },
];

/** An empty row of a list field. */
export const emptyRow = (list: ListField): Row => Object.fromEntries(list.fields.map(({ name }) => [name, ""]));

const fieldValue = (field: CellField, value: string) => {
  if (field.type !== "number") return value;
  return value === "" ? null : Number(value);
};

/** The `fields` the server expects from the form's string values: a number input sends a number, or null when empty. */
export function requestFields(template: TemplateForm, values: Values) {
  return Object.fromEntries(
    template.fields.map((field) => {
      const value = values[field.name];
      if (field.type === "list") {
        const rows = Array.isArray(value) ? value : [];
        return [field.name, rows.map((row) => Object.fromEntries(field.fields.map((cell) => [cell.name, fieldValue(cell, row[cell.name] ?? "")])))];
      }
      const single = typeof value === "string" ? value : "";
      return [field.name, field.type === "number" ? fieldValue(field, single) : single];
    }),
  );
}
