import { useEffect, useEffectEvent, useState } from "react";
import { html as htmlLanguage } from "@codemirror/lang-html";
import { json as jsonLanguage } from "@codemirror/lang-json";
import CodeMirror from "@uiw/react-codemirror";
import { PdfPreview, usePdfPreview } from "@/components/pdf-preview";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import starterData from "./starter-data.json";
import starterHtml from "./templates/invoice.html?raw";

type Engine = "forme" | "chromium";

const HTML_EXTENSIONS = [htmlLanguage()];
const JSON_EXTENSIONS = [jsonLanguage()];
const SHORTCUT = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘↵" : "Ctrl+↵";

/** The data text as a JSON object, or the reason it is not one. */
function parseData(text: string): { data: Record<string, unknown> } | { error: string } {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    return { error: `Sample data is not valid JSON: ${error instanceof Error ? error.message : String(error)}` };
  }
  if (value === null || typeof value !== "object" || Array.isArray(value)) return { error: "Sample data must be a JSON object." };
  return { data: value as Record<string, unknown> };
}

/** Posts the template, data and engine to the Worker: the PDF as a Blob, or the error text it answered with. */
async function render(html: string, data: Record<string, unknown>, engine: Engine): Promise<{ pdf: Blob } | { error: string }> {
  try {
    const response = await fetch("/api/render", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ html, data, engine }),
    });
    if (response.ok) return { pdf: await response.blob() };
    const body: unknown = await response.json().catch(() => null);
    const error = body && typeof body === "object" && "error" in body && typeof body.error === "string" ? body.error : null;
    return { error: error ?? `The server answered ${response.status}.` };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

export function App() {
  const [html, setHtml] = useState(starterHtml);
  const [dataText, setDataText] = useState(() => JSON.stringify(starterData, null, 2));
  const [engine, setEngine] = useState<Engine>("forme");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { preview, show } = usePdfPreview();

  const submit = async () => {
    if (busy) return;
    const parsed = parseData(dataText);
    if ("error" in parsed) {
      setError(parsed.error);
      return;
    }
    setBusy(true);
    setError(null);
    const result = await render(html, parsed.data, engine);
    setBusy(false);
    if ("error" in result) setError(result.error);
    else show(result.pdf, "document.pdf");
  };

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      event.stopPropagation();
      void submit();
    }
  });
  // Capture phase: CodeMirror binds Mod-Enter to insertBlankLine, so the shortcut must stop the event before the editor sees it.
  useEffect(() => {
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, []);

  return (
    <div className="flex h-screen flex-col">
      <header className="border-b px-8 py-5">
        <h1 className="text-lg font-semibold">Template editor</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Fill an HTML template with Mustache data and convert it with <code className="font-mono">POST /v1/convert</code>.
        </p>
      </header>
      <main className="grid min-h-0 flex-1 gap-6 p-8 lg:grid-cols-2">
        <Tabs defaultValue="html" className="flex min-h-0 min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <TabsList>
              <TabsTrigger value="html">Template HTML</TabsTrigger>
              <TabsTrigger value="data">Sample data JSON</TabsTrigger>
            </TabsList>
            <div className="flex items-center gap-3">
              <Select value={engine} onValueChange={(value) => setEngine(value as Engine)}>
                <SelectTrigger aria-label="Engine" className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="chromium">Chromium</SelectItem>
                  <SelectItem value="forme">Forme</SelectItem>
                </SelectContent>
              </Select>
              <Button onClick={() => void submit()} disabled={busy}>
                {busy ? "Rendering…" : "Render PDF"}
                <kbd className="font-mono text-xs opacity-70">{SHORTCUT}</kbd>
              </Button>
            </div>
          </div>
          {error && (
            <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm">
              {error}
            </p>
          )}
          <TabsContent value="html" className="min-h-0 overflow-hidden rounded-lg border">
            <CodeMirror value={html} onChange={setHtml} extensions={HTML_EXTENSIONS} theme="dark" height="100%" className="h-full text-sm" />
          </TabsContent>
          <TabsContent value="data" className="min-h-0 overflow-hidden rounded-lg border">
            <CodeMirror value={dataText} onChange={setDataText} extensions={JSON_EXTENSIONS} theme="dark" height="100%" className="h-full text-sm" />
          </TabsContent>
        </Tabs>
        <section aria-label="PDF preview" className="min-h-0 min-w-0">
          <PdfPreview preview={preview} empty={`Render PDF or press ${SHORTCUT} to see it here.`} />
        </section>
      </main>
    </div>
  );
}
