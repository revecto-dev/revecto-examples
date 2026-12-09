import { useEffect, useRef, useState } from "react";
import type { RenderTask } from "pdfjs-dist";
import { openPdf } from "@/lib/pdf";

/** The first page of the PDF in `data` on a canvas `width` CSS pixels wide; nothing when it cannot be rendered. */
export function FirstPage({ data, width }: { data: ArrayBuffer | undefined; width: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failedFor, setFailedFor] = useState<ArrayBuffer | null>(null);

  useEffect(() => {
    if (!data) return undefined;
    let cancelled = false;
    let renderTask: RenderTask | null = null;
    // pdf.js transfers the buffer it is given to its worker, so it gets a copy.
    const loadingTask = openPdf(new Uint8Array(data.slice(0)));

    (async () => {
      const page = await (await loadingTask.promise).getPage(1);
      if (cancelled) return;
      const scale = (width * (window.devicePixelRatio || 1)) / page.getViewport({ scale: 1 }).width;
      const viewport = page.getViewport({ scale });
      const canvas = canvasRef.current!;
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      renderTask = page.render({ canvas, viewport });
      await renderTask.promise;
    })().catch(() => {
      if (!cancelled) setFailedFor(data);
    });

    return () => {
      cancelled = true;
      renderTask?.cancel();
      void loadingTask.destroy();
    };
  }, [data, width]);

  return data && failedFor === data ? null : <canvas ref={canvasRef} />;
}
