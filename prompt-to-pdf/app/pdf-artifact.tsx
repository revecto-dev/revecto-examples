"use client";

import { useEffect, useRef } from "react";
import { Card, CardHeader, TextCallout, defineArtifactRenderer, partialJSONParse, useThread } from "@openuidev/react-ui";
import { Button } from "@/components/ui/button";
import { kilobytes, parseRenderPdfOutput, type RenderPdfOutput } from "@/lib/render-pdf-output";

interface PdfProps {
  filename: string;
  result: RenderPdfOutput | null;
}

/** The PDF in an iframe with a download button, on a `blob:` URL revoked when the PDF changes or unmounts. */
function PdfView({ filename, pdfBase64, className }: { filename: string; pdfBase64: string; className: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const link = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const bytes = Uint8Array.from(atob(pdfBase64), (char) => char.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    frame.current!.src = url;
    link.current!.href = url;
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
    const result = parseRenderPdfOutput(response);
    const input = (typeof args === "string" ? partialJSONParse(args) : args) as { filename?: unknown } | null;
    const filename = result?.filename || (typeof input?.filename === "string" && input.filename) || "document.pdf";
    return { props: { filename, result }, meta: null };
  },
  preview({ filename, result }) {
    if (!result) return <RenderingCard filename={filename} />;
    if ("error" in result) return <TextCallout variant="danger" title={result.error} />;
    return (
      <Card>
        <CardHeader title={filename} subtitle={kilobytes(result.bytes)} />
        <PdfView filename={filename} pdfBase64={result.pdf_base64} className="h-[480px]" />
      </Card>
    );
  },
  actual: ({ filename, result }) =>
    result && "pdf_base64" in result && <PdfView filename={filename} pdfBase64={result.pdf_base64} className="h-[calc(100dvh-8rem)]" />,
});
