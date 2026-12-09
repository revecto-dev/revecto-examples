import { useCallback, useRef, useState } from "react";
import { DownloadIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface Preview {
  url: string;
  filename: string;
}

/** The PDF on screen as a `blob:` URL; `show` revokes the previous URL before creating the next one. */
export function usePdfPreview() {
  const [preview, setPreview] = useState<Preview | null>(null);
  const current = useRef<string | null>(null);
  const show = useCallback((pdf: Blob, filename: string) => {
    if (current.current) URL.revokeObjectURL(current.current);
    const url = URL.createObjectURL(pdf);
    current.current = url;
    setPreview({ url, filename });
  }, []);
  return { preview, show };
}

/** The PDF in an iframe with a download button, or `empty` before the first render. */
export function PdfPreview({ preview, empty }: { preview: Preview | null; empty: string }) {
  if (!preview) {
    return (
      <div className="flex h-full min-h-[480px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
        {empty}
      </div>
    );
  }
  return (
    <div className="flex h-full min-h-[480px] flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <span className="truncate font-mono text-xs text-muted-foreground">{preview.filename}</span>
        <Button asChild size="sm">
          <a href={preview.url} download={preview.filename}>
            <DownloadIcon />
            Download PDF
          </a>
        </Button>
      </div>
      <iframe title="PDF preview" src={preview.url} className="min-h-0 flex-1 rounded-lg border bg-white" />
    </div>
  );
}
