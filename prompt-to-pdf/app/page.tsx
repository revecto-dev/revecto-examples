"use client";

import { AgentInterface, fetchLLM, vercelAIAdapter, vercelAIMessageFormat } from "@openuidev/react-ui";
import { openuiChatLibrary } from "@openuidev/react-ui/genui-lib";
import { Header } from "@/components/header";
import { renderPdfArtifact } from "./pdf-artifact";

const llm = fetchLLM({ url: "/api/chat", streamAdapter: vercelAIAdapter(), messageFormat: vercelAIMessageFormat });

const reportHtml =
  '<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:sans-serif;margin:40px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:8px;text-align:left}</style></head><body><h1>Weekly report</h1><table><tr><th>Team</th><th>Shipped</th><th>Open issues</th></tr><tr><td>API</td><td>4</td><td>2</td></tr><tr><td>Dashboard</td><td>3</td><td>5</td></tr><tr><td>Docs</td><td>6</td><td>1</td></tr></table><p>All teams are on track for the release.</p></body></html>';

const starters = [
  {
    displayText: "HTML report to PDF",
    prompt: `Can you create a PDF from this HTML report?\n\n${reportHtml}`,
  },
  {
    displayText: "Invoice PDF",
    prompt: "Create a one-page invoice PDF from Acme Corp to Globex for 3 hours of consulting at $150 an hour.",
  },
  {
    displayText: "Two-page report PDF",
    prompt: "Create a two-page report PDF about our Q3 results: revenue up 11%, three regions, one table on each page.",
  },
];

const mix = (color: string, percent: number) => `color-mix(in srgb, ${color} ${percent}%, transparent)`;

/** OpenUI's dark theme on the page's CSS variables; the keys left out keep OpenUI's dark defaults. */
const theme = {
  mode: "dark" as const,
  darkTheme: {
    background: "var(--background)",
    foreground: "var(--card)",
    popoverBackground: "var(--card)",
    textNeutralPrimary: "var(--foreground)",
    textNeutralSecondary: "var(--muted-foreground)",
    textNeutralLink: "var(--primary)",
    textBrand: "var(--primary)",
    textAccentPrimary: "var(--primary-foreground)",
    interactiveAccentDefault: "var(--primary)",
    interactiveAccentHover: mix("var(--primary)", 90),
    interactiveAccentPressed: "var(--primary)",
    interactiveAccentDisabled: mix("var(--primary)", 40),
    borderDefault: "var(--border)",
    borderInteractive: "var(--input)",
    borderInteractiveEmphasis: "var(--primary)",
    borderAccent: "var(--primary)",
    borderAccentEmphasis: "var(--primary)",
    invertedBackground: "var(--primary)",
    fontBody: "var(--font-sans)",
    fontHeading: "var(--font-sans)",
    fontLabel: "var(--font-sans)",
    fontCode: "var(--font-mono)",
    fontNumbers: "var(--font-mono)",
  },
};

export default function Page() {
  return (
    <div className="flex h-dvh flex-col">
      <Header page="Prompt to PDF" />
      <div className="chat relative min-h-0 flex-1">
        <AgentInterface
          llm={llm}
          componentLibrary={openuiChatLibrary}
          artifactRenderers={[renderPdfArtifact]}
          agentName="Prompt to PDF"
          logoUrl="/revecto-logo.svg"
          starters={starters}
          theme={theme}
        />
      </div>
    </div>
  );
}
