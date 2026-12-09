import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { html as htmlLanguage } from "@codemirror/lang-html";
import { json as jsonLanguage } from "@codemirror/lang-json";
import CodeMirror, { EditorView, Prec, keymap } from "@uiw/react-codemirror";
import { FileTextIcon } from "lucide-react";
import { Header } from "@/components/header";
import { PdfPages } from "@/components/pdf-pages";
import { PreviewToolbar } from "@/components/preview-toolbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { savePdf } from "@/lib/pdf";
import { STARTERS, starterFor, type Engine, type Options, type PageSize, type Starter } from "@/starters";

const AUTO_RENDER_DELAY_MS = 1500;
const TAB_HTML = "html";
const TAB_DATA = "data";
const CUSTOM = "custom";
const ENGINES: { value: Engine; label: string }[] = [
  { value: "chromium", label: "Chromium" },
  { value: "forme", label: "Forme" },
];

/** The editor's content: the starter it came from (null once edited), HTML, data as JSON text, engine and options. */
interface EditorState {
  starter: Starter["id"] | null;
  name: string;
  html: string;
  data: string;
  engine: Engine;
  options: Options | null;
}

/** A PDF on screen: a starter's sample, or a render with its engine and time. */
interface Pdf {
  bytes: ArrayBuffer;
  sample?: true;
  engine?: Engine;
  renderMs?: number | null;
}

const chooseStarter = (starter: Starter): EditorState => ({
  starter: starter.id,
  name: starter.id,
  html: starter.html,
  data: JSON.stringify(starter.data, null, 2),
  engine: starter.engine,
  options: starter.options,
});

// Claims Mod-Enter ahead of the default keymap's insertBlankLine; the key event still bubbles to
// the panel, whose keydown handler renders.
const renderKey = Prec.highest(keymap.of([{ key: "Mod-Enter", run: () => true }]));
const HTML_EXTENSIONS = [htmlLanguage(), renderKey, EditorView.lineWrapping];
const JSON_EXTENSIONS = [jsonLanguage(), renderKey, EditorView.lineWrapping];
const BASIC_SETUP = { foldGutter: false };

const engineLabel = (engine: Engine) => ENGINES.find(({ value }) => value === engine)?.label ?? engine;

/** The data text as `{ ok: true, value }` when it is a JSON object (blank counts as `{}`), or `{ ok: false, message }`. */
function parseData(text: string): { ok: true; value: Record<string, unknown> } | { ok: false; message: string } {
  if (!text.trim()) return { ok: true, value: {} };
  try {
    const value: unknown = JSON.parse(text);
    if (value === null || typeof value !== "object" || Array.isArray(value)) return { ok: false, message: "Sample data must be a JSON object." };
    return { ok: true, value: value as Record<string, unknown> };
  } catch (error) {
    return { ok: false, message: (error as Error).message };
  }
}

/** The starter's sample PDF, or null when it has none or it cannot be fetched. */
async function sampleOf(starter: Starter | undefined): Promise<Pdf | null> {
  if (!starter?.sample) return null;
  try {
    const response = await fetch(starter.sample);
    return response.ok ? { bytes: await response.arrayBuffer(), sample: true } : null;
  } catch {
    return null;
  }
}

/** Posts the template, data, engine and options to the Worker: the PDF, or the error text it answered with. */
async function requestRender(state: EditorState, data: Record<string, unknown>): Promise<{ pdf: Pdf } | { error: string }> {
  try {
    const response = await fetch("/api/render", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ html: state.html, data, engine: state.engine, ...(state.options && { options: state.options }) }),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      return { error: body?.error ?? `The server answered ${response.status}.` };
    }
    const renderMs = Number(response.headers.get("X-Render-Time-Ms") ?? Number.NaN);
    return { pdf: { bytes: await response.arrayBuffer(), engine: state.engine, renderMs: Number.isFinite(renderMs) ? renderMs : null } };
  } catch (error) {
    return { error: (error as Error).message };
  }
}

function PreviewState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 p-6 text-center">
      <p className="text-sm font-medium">{title}</p>
      {description && <p className="text-sm text-muted-foreground">{description}</p>}
    </div>
  );
}

/**
 * The template editor: the HTML and its sample JSON data, an engine, and the PDF the Worker renders
 * from them. Render runs on the button or Cmd/Ctrl+Enter; with Auto-render on, it also runs 1.5 s
 * after the last edit. The invoice starter opens on its sample PDF until the first render.
 */
export function App() {
  const [state, setState] = useState(() => chooseStarter(starterFor(window.location.search)));
  const [tab, setTab] = useState(TAB_HTML);
  const [autoRender, setAutoRender] = useState(false);
  const [pdf, setPdf] = useState<Pdf | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [viewerError, setViewerError] = useState<ArrayBuffer | null>(null);

  // Timers read the latest values through refs, so a render scheduled
  // before an edit still sends what the editor shows when it fires.
  const latest = useRef(state);
  const seq = useRef(0);
  const renderTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const starter = STARTERS.find(({ id }) => id === state.starter);
  const parsed = parseData(state.data);
  const filename = `${state.name}.pdf`;

  const renderNow = useCallback(async (manual: boolean) => {
    clearTimeout(renderTimer.current);
    const current = latest.current;
    const data = parseData(current.data);
    if (!data.ok) {
      if (manual) setTab(TAB_DATA);
      return;
    }
    const mine = ++seq.current;
    setRendering(true);
    const outcome = await requestRender(current, data.value);
    if (mine !== seq.current) return;
    setRendering(false);
    if ("pdf" in outcome) {
      setPdf(outcome.pdf);
      setFailed(null);
    } else {
      setPdf(null);
      setFailed(outcome.error);
    }
  }, []);

  const update = (next: EditorState) => {
    setState(next);
    latest.current = next;
    clearTimeout(renderTimer.current);
    if (autoRender) renderTimer.current = setTimeout(() => void renderNow(false), AUTO_RENDER_DELAY_MS);
  };

  // A starter shows its sample PDF, when it has one, until the first render replaces it.
  const showSample = useCallback((chosen: Starter | undefined) => {
    const mine = ++seq.current;
    setRendering(false);
    setFailed(null);
    setPdf(null);
    void sampleOf(chosen).then((sample) => {
      if (sample && mine === seq.current) setPdf(sample);
    });
  }, []);

  useEffect(() => {
    showSample(STARTERS.find(({ id }) => id === latest.current.starter));
    return () => clearTimeout(renderTimer.current);
  }, [showSample]);

  const selectStarter = (id: string) => {
    const chosen = STARTERS.find((item) => item.id === id);
    if (!chosen) return;
    const next = chooseStarter(chosen);
    setState(next);
    latest.current = next;
    clearTimeout(renderTimer.current);
    showSample(chosen);
    const url = new URL(window.location.href);
    url.searchParams.set("starter", chosen.id);
    window.history.replaceState(null, "", url);
  };

  const onAutoRenderChange = (on: boolean) => {
    setAutoRender(on);
    clearTimeout(renderTimer.current);
    if (on) void renderNow(false);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    void renderNow(true);
  };

  const bytes = pdf?.bytes ?? null;
  const unviewable = bytes !== null && viewerError === bytes;
  const preview = failed ? (
    <div className="absolute inset-0 overflow-auto p-6">
      <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm">
        <p className="font-medium">Render failed</p>
        <p className="mt-1 text-muted-foreground">{failed}</p>
      </div>
    </div>
  ) : unviewable ? (
    <PreviewState title="Preview unavailable" description="This PDF can't be shown here. Download it to open it." />
  ) : bytes ? (
    <PdfPages data={bytes} zoom={zoom} onPageCount={setPageCount} onPageChange={setPage} onError={() => setViewerError(bytes)} />
  ) : rendering ? (
    <PreviewState title="Rendering…" />
  ) : (
    <PreviewState title="Render to preview" description="The PDF of this template appears here." />
  );

  const meta = pdf?.sample
    ? "Sample PDF"
    : pdf?.engine
      ? [engineLabel(pdf.engine), typeof pdf.renderMs === "number" && `${pdf.renderMs} ms`].filter(Boolean).join(" · ")
      : null;

  return (
    <div className="flex h-dvh min-h-[560px] flex-col">
      <Header page="Template editor" />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2 lg:px-6">
        <label className="font-mono text-xs text-muted-foreground" htmlFor="starter">
          Starter
        </label>
        <Select value={state.starter ?? CUSTOM} onValueChange={selectStarter}>
          <SelectTrigger id="starter" size="sm" className="w-64 min-w-0">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={CUSTOM} className="hidden">
              Custom
            </SelectItem>
            {STARTERS.map(({ id, label }) => (
              <SelectItem key={id} value={id}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {meta && (
          <span className="ms-auto font-mono text-xs text-muted-foreground" aria-live="polite">
            {meta}
          </span>
        )}
      </div>
      <main className="bg-grid min-h-0 flex-1 p-4 lg:p-6" onKeyDown={onKeyDown}>
        <div className="flex h-full flex-col overflow-hidden rounded-md border bg-card">
          <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b px-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="shrink-0 text-sm font-semibold">Template</span>
              <Badge variant="secondary" className="min-w-0 shrink gap-1.5">
                <FileTextIcon className="size-3" />
                <span className="truncate">{starter?.label ?? "Custom"}</span>
              </Badge>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              <Select value={state.engine} onValueChange={(engine) => update({ ...latest.current, starter: null, engine: engine as Engine })}>
                <SelectTrigger size="sm" aria-label="Engine">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ENGINES.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <label className="flex items-center gap-2 text-sm whitespace-nowrap">
                <Switch checked={autoRender} onCheckedChange={onAutoRenderChange} />
                Auto-render
              </label>
              <Button size="sm" onClick={() => void renderNow(true)}>
                {rendering ? "Rendering…" : "Render PDF"}
              </Button>
            </div>
          </div>
          <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
            <ResizablePanel defaultSize="46%" minSize="25%">
              <Tabs value={tab} onValueChange={setTab} className="h-full gap-0">
                <div className="flex h-10 shrink-0 items-center border-b px-2">
                  <TabsList variant="line">
                    <TabsTrigger value={TAB_HTML}>Template HTML</TabsTrigger>
                    <TabsTrigger value={TAB_DATA}>Sample data JSON</TabsTrigger>
                  </TabsList>
                </div>
                <TabsContent value={TAB_HTML} className="min-h-0 overflow-auto">
                  <CodeMirror
                    value={state.html}
                    onChange={(html) => update({ ...latest.current, starter: null, html })}
                    extensions={HTML_EXTENSIONS}
                    theme="dark"
                    basicSetup={BASIC_SETUP}
                    height="100%"
                    aria-label="Template HTML"
                    className="h-full text-sm"
                  />
                </TabsContent>
                <TabsContent value={TAB_DATA} className="flex min-h-0 flex-col overflow-auto">
                  {!parsed.ok && (
                    <div role="alert" className="border-b border-destructive/50 bg-destructive/10 px-4 py-3 text-sm">
                      <p className="font-medium">Invalid sample data</p>
                      <p className="mt-1 text-muted-foreground">{parsed.message}</p>
                    </div>
                  )}
                  <CodeMirror
                    value={state.data}
                    onChange={(data) => update({ ...latest.current, starter: null, data })}
                    extensions={JSON_EXTENSIONS}
                    theme="dark"
                    basicSetup={BASIC_SETUP}
                    height="100%"
                    aria-label="Sample data JSON"
                    className="min-h-0 flex-1 text-sm"
                  />
                </TabsContent>
              </Tabs>
            </ResizablePanel>
            <ResizableHandle withHandle />
            <ResizablePanel defaultSize="54%" minSize="25%">
              <div className="flex h-full flex-col">
                <PreviewToolbar
                  filename={filename}
                  page={bytes ? page : 1}
                  pageCount={bytes ? pageCount : 1}
                  zoom={zoom}
                  onZoomChange={setZoom}
                  pageSize={state.options?.paper_size ?? "A4"}
                  onPageSizeChange={(size: PageSize) => update({ ...latest.current, starter: null, options: { paper_size: size } })}
                  onDownload={bytes ? () => savePdf(filename, bytes) : undefined}
                />
                <div className="relative flex-1 overflow-hidden bg-muted">{preview}</div>
              </div>
            </ResizablePanel>
          </ResizablePanelGroup>
        </div>
      </main>
    </div>
  );
}
