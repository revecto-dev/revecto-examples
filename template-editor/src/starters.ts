import certificate from "./templates/certificate.html?raw";
import invoice from "./templates/invoice.html?raw";
import receipt from "./templates/receipt.html?raw";
import report from "./templates/report.html?raw";
import starterData from "./starter-data.json";

export type Engine = "forme" | "chromium";
export type PageSize = "A4" | "A5" | "Letter" | "Legal";

export interface Options {
  paper_size?: PageSize;
  landscape?: boolean;
}

export interface Starter {
  id: keyof typeof starterData;
  label: string;
  html: string;
  data: Record<string, unknown>;
  engine: Engine;
  options: Options | null;
  /** The sample PDF shown before the first render, when the starter has one. */
  sample: string | null;
}

/** The editor's starters, in menu order: the gallery templates with their sample data, engine and options. */
export const STARTERS: Starter[] = [
  { id: "invoice", label: "Invoice", html: invoice, data: starterData.invoice, engine: "forme", options: null, sample: "/samples/invoice.pdf" },
  { id: "receipt", label: "Receipt", html: receipt, data: starterData.receipt, engine: "forme", options: { paper_size: "A5" }, sample: null },
  {
    id: "certificate",
    label: "Certificate",
    html: certificate,
    data: starterData.certificate,
    engine: "chromium",
    options: { landscape: true },
    sample: null,
  },
  { id: "report", label: "Report with chart", html: report, data: starterData.report, engine: "chromium", options: null, sample: null },
];

/** The starter `?starter=<id>` names, or the invoice. */
export const starterFor = (search: string) => STARTERS.find(({ id }) => id === new URLSearchParams(search).get("starter")) ?? STARTERS[0];
