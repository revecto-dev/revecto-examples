import { useState, type FormEvent } from "react";
import { PlusIcon, XIcon } from "lucide-react";
import { PdfPreview, usePdfPreview } from "@/components/pdf-preview";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TEMPLATES, emptyRow, requestFields, type Field, type ListField, type Row, type TemplateForm, type Values } from "@/forms";

const initialValues = () => Object.fromEntries(TEMPLATES.map(({ id, sample }) => [id, structuredClone(sample)])) as Record<TemplateForm["id"], Values>;

/** Posts the form to the server: the PDF as a Blob, or the error text the API answered with. */
async function render(template: TemplateForm, values: Values): Promise<{ pdf: Blob } | { error: string }> {
  try {
    const response = await fetch("/api/render", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ template: template.id, fields: requestFields(template, values) }),
    });
    if (response.ok) return { pdf: await response.blob() };
    const body: unknown = await response.json().catch(() => null);
    const error = body && typeof body === "object" && "error" in body && typeof body.error === "string" ? body.error : null;
    return { error: error ?? `The server answered ${response.status}.` };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

function SingleField({ id, field, value, onChange }: { id: string; field: Exclude<Field, ListField>; value: string; onChange: (value: string) => void }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{field.label}</Label>
      {field.type === "select" ? (
        <select
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-9 rounded-md border border-input bg-input/30 px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {field.options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : (
        <Input
          id={id}
          type={field.type}
          step={field.type === "number" ? "any" : undefined}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </div>
  );
}

function RowsField({ id, field, rows, onChange }: { id: string; field: ListField; rows: Row[]; onChange: (rows: Row[]) => void }) {
  const setCell = (index: number, name: string, value: string) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, [name]: value } : row)));
  const columns = { gridTemplateColumns: `${field.fields.map((cell) => (cell.type === "number" ? "7rem" : "minmax(0,1fr)")).join(" ")} 2.25rem` };
  return (
    <fieldset className="col-span-full grid gap-2">
      <legend className="mb-2 text-sm font-medium">{field.label}</legend>
      <div className="grid gap-2 font-mono text-xs text-muted-foreground" style={columns} aria-hidden="true">
        {field.fields.map((cell) => (
          <span key={cell.name} className={cell.type === "number" ? "text-right" : undefined}>
            {cell.label}
          </span>
        ))}
      </div>
      {rows.map((row, index) => (
        <div key={index} className="grid items-center gap-2" style={columns}>
          {field.fields.map((cell) => (
            <Input
              key={cell.name}
              id={`${id}-${index}-${cell.name}`}
              aria-label={`${cell.label}, row ${index + 1}`}
              type={cell.type}
              step={cell.type === "number" ? "any" : undefined}
              className={cell.type === "number" ? "text-right tabular-nums" : undefined}
              value={row[cell.name] ?? ""}
              onChange={(event) => setCell(index, cell.name, event.target.value)}
            />
          ))}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Remove row ${index + 1}`}
            disabled={rows.length <= field.min}
            onClick={() => onChange(rows.filter((_, i) => i !== index))}
          >
            <XIcon />
          </Button>
        </div>
      ))}
      <div>
        <Button type="button" variant="ghost" size="sm" disabled={rows.length >= field.max} onClick={() => onChange([...rows, emptyRow(field)])}>
          <PlusIcon />
          Add row
        </Button>
      </div>
    </fieldset>
  );
}

export function App() {
  const [selected, setSelected] = useState<TemplateForm["id"]>("invoice");
  const [values, setValues] = useState(initialValues);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { preview, show } = usePdfPreview();

  const template = TEMPLATES.find(({ id }) => id === selected) ?? TEMPLATES[0];
  const current = values[template.id];
  const setField = (name: string, value: string | Row[]) =>
    setValues((all) => ({ ...all, [template.id]: { ...all[template.id], [name]: value } }));

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await render(template, current);
    setBusy(false);
    if ("error" in result) setError(result.error);
    else show(result.pdf, `${template.id}.pdf`);
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b px-8 py-5">
        <h1 className="text-lg font-semibold">Template gallery</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Fill one of your saved templates and render it with <code className="font-mono">POST /v1/render</code>.
        </p>
      </header>
      <main className="grid flex-1 gap-6 p-8 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-6">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4" role="radiogroup" aria-label="Template">
            {TEMPLATES.map((option) => (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={option.id === selected}
                onClick={() => setSelected(option.id)}
                className="rounded-xl border bg-card p-4 text-left transition-colors outline-none hover:border-primary/60 focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-checked:border-primary"
              >
                <span className="block text-sm font-medium">{option.name}</span>
                <span className="mt-1 block font-mono text-xs text-muted-foreground">{option.page}</span>
              </button>
            ))}
          </div>
          <Card>
            <CardHeader>
              <CardTitle>{template.name}</CardTitle>
              <CardDescription>{template.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="grid gap-4 md:grid-cols-2" noValidate onSubmit={onSubmit}>
                {template.fields.map((field) => {
                  const id = `${template.id}-${field.name}`;
                  const value = current[field.name];
                  return field.type === "list" ? (
                    <RowsField key={id} id={id} field={field} rows={Array.isArray(value) ? value : []} onChange={(rows) => setField(field.name, rows)} />
                  ) : (
                    <SingleField key={id} id={id} field={field} value={typeof value === "string" ? value : ""} onChange={(next) => setField(field.name, next)} />
                  );
                })}
                <div className="col-span-full flex flex-col gap-3 pt-2">
                  <div>
                    <Button type="submit" disabled={busy}>
                      {busy ? "Creating…" : "Create PDF"}
                    </Button>
                  </div>
                  {error && (
                    <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm">
                      {error}
                    </p>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
        <section aria-label="PDF preview" className="min-w-0">
          <PdfPreview preview={preview} empty="Create a PDF to see it here." />
        </section>
      </main>
    </div>
  );
}
