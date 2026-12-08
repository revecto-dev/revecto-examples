"use client";

import { useEffect, useRef } from "react";
import { Card, CardHeader, TextCallout, defineArtifactRenderer, partialJSONParse, useThread } from "@openuidev/react-ui";
import { Button } from "@/components/ui/button";

interface PdfProps {
  filename: string;
  done: boolean;
  bytes: number | null;
  pdfBase64: string | null;
  error: string | null;
}

/** The tool result as an object: the chat client hands it over as the JSON string the stream carried. */
function parseResponse(response: unknown): Record<string, unknown> | null {
  if (typeof response !== "string") return null;
  try {
    const parsed: unknown = JSON.parse(response);
    return parsed !== null && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function pdfBlob(base64: string): Blob {
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  return new Blob([bytes], { type: "application/pdf" });
}

const kilobytes = (bytes: number) => `${Math.round((bytes / 1024) * 10) / 10} KB`;

/** The PDF in an iframe with a download button, on a `blob:` URL revoked when the PDF changes or unmounts. */
function PdfView({ filename, pdfBase64, className }: { filename: string; pdfBase64: string; className: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const link = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(pdfBlob(pdfBase64));
    if (frame.current) frame.current.src = url;
    if (link.current) link.current.href = url;
    return () => URL.revokeObjectURL(url);
  }, [pdfBase64]);
  return (
    <div className="flex flex-col gap-3">
      <div>
        <Button asChild size="sm">
          <a ref={link} download={filename}>
            Download PDF
          </a>
        </Button>
      </div>
      <iframe ref={frame} title={filename} className={`w-full rounded-lg border bg-white ${className}`} />
    </div>
  );
}

/** A call with no result yet: it reads "Stopped" once the run has ended without one. */
function RenderingCard({ filename }: { filename: string }) {
  const isRunning = useThread((state) => state.isRunning);
  return (
    <Card>
      <CardHeader title={filename} subtitle={isRunning ? "Rendering…" : "Stopped"} />
    </Card>
  );
}

/** Shows each `render_pdf` result: the file name and size, the PDF and a download button, or the API's error. */
export const renderPdfArtifact = defineArtifactRenderer<PdfProps>({
  type: "pdf",
  toolName: "render_pdf",
  parser({ args, response }) {
    const input = (typeof args === "string" ? partialJSONParse(args) : args) as Record<string, unknown> | null;
    const result = parseResponse(response);
    const filename =
      (typeof result?.filename === "string" && result.filename) || (typeof input?.filename === "string" && input.filename) || "document.pdf";
    return {
      props: {
        filename,
        done: result !== null,
        bytes: typeof result?.bytes === "number" ? result.bytes : null,
        pdfBase64: typeof result?.pdf_base64 === "string" ? result.pdf_base64 : null,
        error: typeof result?.error === "string" ? result.error : null,
      },
      meta: null,
    };
  },
  preview({ filename, done, bytes, pdfBase64, error }) {
    if (!done) return <RenderingCard filename={filename} />;
    if (pdfBase64 === null) return <TextCallout variant="danger" title={error ?? "Rendering failed"} />;
    return (
      <Card>
        <CardHeader title={filename} subtitle={bytes === null ? undefined : kilobytes(bytes)} />
        <PdfView filename={filename} pdfBase64={pdfBase64} className="h-[480px]" />
      </Card>
    );
  },
  actual: ({ filename, pdfBase64 }) =>
    pdfBase64 && <PdfView filename={filename} pdfBase64={pdfBase64} className="h-[calc(100dvh-8rem)]" />,
});
