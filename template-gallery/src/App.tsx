import { useEffect, useState, type FormEvent } from "react";
import { PlusIcon, XIcon } from "lucide-react";
import { apiCallCommand } from "@/api-call";
import { FirstPage } from "@/components/first-page";
import { Header } from "@/components/header";
import { PdfPages } from "@/components/pdf-pages";
import { PreviewToolbar } from "@/components/preview-toolbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TEMPLATES, emptyRow, requestFields, type CellField, type Field, type ListField, type Row, type TemplateForm, type Values } from "@/forms";
import { useMediaQuery } from "@/hooks/use-media-query";
import { savePdf } from "@/lib/pdf";
import { TEMPLATES as SERVER_TEMPLATES } from "../server/templates";

type TemplateId = TemplateForm["id"];

interface Result {
  bytes: ArrayBuffer;
  renderMs: number | null;
  command: string;
}

interface Outcome {
  result?: Result;
  error?: string;
}

const mono = "font-mono text-xs text-muted-foreground";

const initialValues = () => Object.fromEntries(TEMPLATES.map(({ id, sample }) => [id, structuredClone(sample)])) as Record<TemplateId, Values>;

/** The template `?template=<id>` names, or the first one. */
function templateFor(search: string): TemplateId {
  const id = new URLSearchParams(search).get("template");
  return TEMPLATES.find((template) => template.id === id)?.id ?? TEMPLATES[0].id;
}

// One fetch per sample for the page's lifetime, shared by the rail thumbnail and the viewer.
const samples = new Map<TemplateId, Promise<ArrayBuffer>>();
function sampleBytes(id: TemplateId) {
  if (!samples.has(id)) {
    samples.set(
      id,
      fetch(`/samples/${id}.pdf`).then((response) => {
        if (!response.ok) throw new Error(`/samples/${id}.pdf answered ${response.status}`);
        return response.arrayBuffer();
      }),
    );
  }
  return samples.get(id)!;
}

/** The sample PDF of a template as `{ bytes }`, `{ error }` once it fails, or `{}` while it loads. */
function useSample(id: TemplateId) {
  const [state, setState] = useState<{ id: TemplateId; value: { bytes?: ArrayBuffer; error?: true } }>({ id, value: {} });
  useEffect(() => {
    let active = true;
    sampleBytes(id).then(
      (bytes) => active && setState({ id, value: { bytes } }),
      () => active && setState({ id, value: { error: true } }),
    );
    return () => {
      active = false;
    };
  }, [id]);
  return state.id === id ? state.value : {};
}

/** Posts the form to the server: the PDF with its render time and the equivalent `curl`, or the error text it answered with. */
async function render(template: TemplateForm, values: Values): Promise<Outcome> {
  const fields = requestFields(template, values);
  try {
    const response = await fetch("/api/render", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ template: template.id, fields }),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      return { error: body?.error ?? `The server answered ${response.status}.` };
    }
    const renderMs = Number(response.headers.get("X-Render-Time-Ms") ?? Number.NaN);
    const { engine, options, setting, build } = SERVER_TEMPLATES[template.id];
    const built = build(fields);
    const data = "data" in built ? built.data : {};
    return {
      result: {
        bytes: await response.arrayBuffer(),
        renderMs: Number.isFinite(renderMs) ? renderMs : null,
        command: apiCallCommand(template.id, { setting, engine, options, data }),
      },
    };
  } catch (error) {
    return { error: (error as Error).message };
  }
}

function status(busy: boolean, result: Result | undefined) {
  if (busy) return "Creating…";
  if (!result) return "Showing the sample PDF";
  return result.renderMs === null ? "Created" : `Created in ${result.renderMs} ms`;
}

function Control({ id, field, value, label, onChange }: { id: string; field: Exclude<Field, ListField>; value: string; label?: string; onChange: (value: string) => void }) {
  if (field.type === "select") {
    return (
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} aria-label={label} size="sm" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {field.options.map((option) => (
            <SelectItem key={option} value={option}>
              {option}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }
  return (
    <Input
      id={id}
      type={field.type}
      step={field.type === "number" ? "any" : undefined}
      inputMode={field.type === "number" ? "decimal" : undefined}
      aria-label={label}
      className={field.type === "number" ? "h-8 text-right tabular-nums" : "h-8"}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

function SingleField({ id, field, value, onChange }: { id: string; field: Exclude<Field, ListField>; value: string; onChange: (value: string) => void }) {
  return (
    <div className="grid min-w-0 gap-2">
      <Label className={mono} htmlFor={id}>
        {field.label}
      </Label>
      <Control id={id} field={field} value={value} onChange={onChange} />
    </div>
  );
}

/** A number column wide enough for its one-line mono header and its longest sample value, and never under 5rem. */
function numberColumnWidth(cell: CellField, sampleRows: Row[]) {
  const digits = Math.max(...sampleRows.map((row) => String(row[cell.name]).length));
  return `${Math.max(5, Math.ceil(cell.label.length / 2) + 1, Math.ceil(digits * 0.6 + 2.5))}rem`;
}

interface ListFieldTableProps {
  template: TemplateId;
  field: ListField;
  rows: Row[];
  sampleRows: Row[];
  onChange: (rows: Row[]) => void;
}

/**
 * A list field as a table: one row per entry, the text columns taking the width the number columns
 * leave. In a container narrower than 26rem each row stacks instead: the text cells on their own
 * line, then the numbers, each under its own visible label.
 */
function ListFieldTable({ template, field, rows, sampleRows, onChange }: ListFieldTableProps) {
  const setCell = (index: number, name: string, value: string) => onChange(rows.map((row, i) => (i === index ? { ...row, [name]: value } : row)));
  const headingId = `${template}-${field.name}-heading`;
  const numbers = field.fields.filter((cell) => cell.type === "number").length;
  const stacked = { gridTemplateColumns: `repeat(${numbers}, minmax(0, 1fr)) auto` };
  return (
    <section className="@container col-span-full" aria-labelledby={headingId}>
      <h3 id={headingId} className="text-sm font-medium">
        {field.label}
      </h3>
      <table className="mt-2 block w-full @min-[26rem]:-mx-1 @min-[26rem]:table @min-[26rem]:w-[calc(100%+--spacing(2))] @min-[26rem]:table-fixed @min-[26rem]:border-separate @min-[26rem]:border-spacing-y-2">
        <colgroup>
          {field.fields.map((cell) => (
            <col key={cell.name} style={cell.type === "number" ? { width: numberColumnWidth(cell, sampleRows) } : undefined} />
          ))}
          <col className="w-10" />
        </colgroup>
        <thead className="hidden @min-[26rem]:table-header-group">
          <tr>
            {field.fields.map((cell) => (
              <th key={cell.name} scope="col" className={`${mono} px-1 font-medium whitespace-nowrap ${cell.type === "number" ? "text-right" : "text-left"}`}>
                {cell.label}
              </th>
            ))}
            <th scope="col">
              <span className="sr-only">Remove</span>
            </th>
          </tr>
        </thead>
        <tbody className="block @min-[26rem]:table-row-group">
          {rows.map((row, index) => (
            <tr key={index} className="grid items-end gap-2 border-b py-3 @min-[26rem]:table-row @min-[26rem]:border-0 @min-[26rem]:py-0" style={stacked}>
              {field.fields.map((cell) => (
                <td
                  key={cell.name}
                  className={`flex flex-col gap-1 @min-[26rem]:table-cell @min-[26rem]:px-1 @min-[26rem]:align-middle ${cell.type === "number" ? "" : "col-span-full"}`}
                >
                  <span className={`${mono} font-medium @min-[26rem]:hidden`} aria-hidden="true">
                    {cell.label}
                  </span>
                  <Control
                    id={`${template}-${field.name}-${index}-${cell.name}`}
                    field={cell}
                    label={`${cell.label}, row ${index + 1}`}
                    value={row[cell.name] ?? ""}
                    onChange={(value) => setCell(index, cell.name, value)}
                  />
                </td>
              ))}
              <td className="text-right @min-[26rem]:table-cell @min-[26rem]:px-1 @min-[26rem]:align-middle">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove row ${index + 1}`}
                  disabled={rows.length <= field.min}
                  onClick={() => onChange(rows.filter((_, i) => i !== index))}
                >
                  <XIcon />
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Button type="button" className="mt-1" variant="ghost" size="sm" disabled={rows.length >= field.max} onClick={() => onChange([...rows, emptyRow(field)])}>
        <PlusIcon />
        Add row
      </Button>
    </section>
  );
}

interface FormPaneProps {
  template: TemplateForm;
  values: Values;
  onChange: (name: string, value: string | Row[]) => void;
  busy: boolean;
  outcome: Outcome | undefined;
  onSubmit: (event: FormEvent) => void;
}

function FormPane({ template, values, onChange, busy, outcome, onSubmit }: FormPaneProps) {
  const result = outcome?.result;
  return (
    <form className="flex min-h-0 flex-col border-b bg-card md:border-e md:border-b-0" noValidate onSubmit={onSubmit}>
      <div className="border-b px-6 py-4">
        <h2 className="text-base font-semibold">{template.name}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{template.description}</p>
        <p className={`${mono} mt-2 flex items-center gap-2`}>
          <span className="rounded-md bg-muted px-2 py-0.5 font-medium text-foreground">POST</span>
          <span>/v1/render · template {template.id}</span>
        </p>
      </div>
      <div className="scrollbar-thin @container min-h-0 flex-1 overflow-y-auto p-6">
        <div className="grid content-start gap-4 @md:grid-cols-2">
          {template.fields.map((field) =>
            field.type === "list" ? (
              <ListFieldTable
                key={field.name}
                template={template.id}
                field={field}
                rows={values[field.name] as Row[]}
                sampleRows={template.sample[field.name] as Row[]}
                onChange={(rows) => onChange(field.name, rows)}
              />
            ) : (
              <SingleField
                key={field.name}
                id={`${template.id}-${field.name}`}
                field={field}
                value={values[field.name] as string}
                onChange={(value) => onChange(field.name, value)}
              />
            ),
          )}
        </div>
      </div>
      <div className="flex flex-col gap-3 border-t px-6 py-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button type="submit" disabled={busy}>
            Create PDF
          </Button>
          <p className={mono} aria-live="polite">
            {status(busy, result)}
          </p>
        </div>
        {outcome?.error && (
          <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm">
            {outcome.error}
          </p>
        )}
        {result && (
          <details className="text-sm">
            <summary className="inline-flex h-6 cursor-pointer items-center rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
              Show the API call
            </summary>
            <pre className="scrollbar-thin mt-2 max-h-64 overflow-auto rounded-md border bg-background p-4 font-mono text-xs">
              <code>{result.command}</code>
            </pre>
          </details>
        )}
      </div>
    </form>
  );
}

function ViewerPane({ template, result }: { template: TemplateForm; result: Result | undefined }) {
  const sample = useSample(template.id);
  const bytes = result?.bytes ?? sample.bytes;
  const filename = `${template.id}.pdf`;
  const [zoom, setZoom] = useState(1);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [failedFor, setFailedFor] = useState<ArrayBuffer | null>(null);
  const failed = (!result && sample.error) || (bytes && failedFor === bytes);

  return (
    <section className="flex h-[70vh] min-h-0 flex-col md:h-auto" aria-label="PDF preview">
      <PreviewToolbar
        filename={filename}
        page={page}
        pageCount={pageCount}
        zoom={zoom}
        onZoomChange={setZoom}
        onDownload={bytes ? () => savePdf(filename, bytes) : undefined}
      >
        <span className={`${mono} hidden shrink-0 rounded-sm border px-2 py-0.5 whitespace-nowrap xl:inline`}>{template.page}</span>
      </PreviewToolbar>
      <div className="bg-grid relative min-h-0 flex-1 overflow-hidden bg-background">
        {failed ? (
          <div className="flex h-full flex-col items-center justify-center gap-1 p-6 text-center">
            <p className="text-sm font-medium">Preview unavailable</p>
            <p className="text-sm text-muted-foreground">This PDF can't be shown here. Download it to open it.</p>
          </div>
        ) : (
          bytes && <PdfPages data={bytes} zoom={zoom} onPageCount={setPageCount} onPageChange={setPage} onError={() => setFailedFor(bytes)} />
        )}
      </div>
    </section>
  );
}

function SampleThumbnail({ id }: { id: TemplateId }) {
  const sample = useSample(id);
  return sample.error ? null : <FirstPage data={sample.bytes} width={56} />;
}

function RailTab({ template, vertical }: { template: TemplateForm; vertical: boolean }) {
  return (
    <TabsTrigger
      value={template.id}
      className={
        vertical
          ? "h-auto w-full justify-start gap-3 rounded-lg border border-transparent p-2 text-left after:hidden group-data-[variant=line]/tabs-list:data-[state=active]:bg-primary/10 dark:group-data-[variant=line]/tabs-list:data-[state=active]:border-primary/30 dark:group-data-[variant=line]/tabs-list:data-[state=active]:bg-primary/10"
          : "flex-none px-3"
      }
    >
      {vertical && (
        <span className="grid size-16 shrink-0 place-items-center rounded-md border bg-muted [&_canvas]:h-auto [&_canvas]:max-h-14 [&_canvas]:w-auto [&_canvas]:max-w-14 [&_canvas]:bg-white [&_canvas]:shadow-sm">
          <SampleThumbnail id={template.id} />
        </span>
      )}
      <span className="flex min-w-0 flex-col">
        <span className="text-sm font-medium text-foreground">{template.name}</span>
        {vertical && <span className={mono}>{template.page}</span>}
      </span>
    </TabsTrigger>
  );
}

/**
 * The template gallery: a rail of the four templates, the selected one's form and a viewer that
 * shows its sample PDF until Create PDF replaces it with the rendered one. Below `lg` the rail is a
 * row of tabs above the form and the viewer.
 */
export function App() {
  const [selected, setSelected] = useState(() => templateFor(window.location.search));
  const [values, setValues] = useState(initialValues);
  const [busy, setBusy] = useState<Partial<Record<TemplateId, boolean>>>({});
  const [outcomes, setOutcomes] = useState<Partial<Record<TemplateId, Outcome>>>({});
  const vertical = useMediaQuery("(min-width: 1024px)");

  const select = (value: string) => {
    const id = templateFor(`?template=${value}`);
    setSelected(id);
    const url = new URL(window.location.href);
    url.searchParams.set("template", id);
    window.history.replaceState(null, "", url);
  };

  const setValue = (name: string, value: string | Row[]) =>
    setValues((previous) => ({ ...previous, [selected]: { ...previous[selected], [name]: value } }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const template = TEMPLATES.find(({ id }) => id === selected)!;
    const { id } = template;
    if (busy[id]) return;
    setBusy((previous) => ({ ...previous, [id]: true }));
    setOutcomes((previous) => ({ ...previous, [id]: { result: previous[id]?.result } }));
    const outcome = await render(template, values[id]);
    // A failed render keeps the last rendered PDF on screen.
    setOutcomes((previous) => ({ ...previous, [id]: outcome.result ? outcome : { ...outcome, result: previous[id]?.result } }));
    setBusy((previous) => ({ ...previous, [id]: false }));
  };

  return (
    <div className="flex min-h-dvh flex-col md:h-dvh">
      <Header page="Template gallery" />
      <Tabs value={selected} onValueChange={select} orientation={vertical ? "vertical" : "horizontal"} className="min-h-0 flex-1 gap-0">
        <nav
          className="scrollbar-thin shrink-0 overflow-x-auto border-b px-4 py-2 lg:bg-grid lg:w-60 lg:overflow-y-auto lg:border-e lg:border-b-0 lg:px-3 lg:py-5"
          aria-label="Templates"
        >
          <p className={`${mono} hidden px-2 pb-3 lg:block`}>Templates</p>
          <TabsList variant="line" className={vertical ? "w-full gap-1" : undefined}>
            {TEMPLATES.map((item) => (
              <RailTab key={item.id} template={item} vertical={vertical} />
            ))}
          </TabsList>
        </nav>
        {TEMPLATES.map((item) => (
          <TabsContent
            key={item.id}
            value={item.id}
            className="grid min-h-0 flex-1 md:grid-cols-[minmax(0,5fr)_minmax(0,4fr)] lg:grid-cols-[minmax(360px,min(520px,50%))_minmax(0,1fr)]"
          >
            <FormPane
              template={item}
              values={values[item.id]}
              onChange={setValue}
              busy={Boolean(busy[item.id])}
              outcome={outcomes[item.id]}
              onSubmit={submit}
            />
            <ViewerPane template={item} result={outcomes[item.id]?.result} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
