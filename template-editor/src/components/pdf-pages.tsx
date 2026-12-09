import "pdfjs-dist/web/pdf_viewer.css";
import { useEffect, useRef } from "react";
import { openPdf } from "@/lib/pdf";
// `pdf_viewer.mjs` reads `globalThis.pdfjsLib` when it evaluates, which the `pdfjs-dist` import
// behind `@/lib/pdf` sets, so these imports stay below it.
import { AnnotationMode } from "pdfjs-dist";
import { EventBus, PDFViewer } from "pdfjs-dist/web/pdf_viewer.mjs";

interface PdfPagesProps {
  data: ArrayBuffer;
  /** 1 fits the page to the container. */
  zoom: number;
  onPageCount: (count: number) => void;
  onPageChange: (page: number) => void;
  onError: (message: string) => void;
}

/**
 * A PDF in pdf.js `PDFViewer`, filling a `relative` stage: the viewer renders pages lazily, scales
 * them and tracks the current page.
 *
 * Pages are scaled to fit the container, width and height, times `zoom`. The viewer does not
 * re-apply a preset scale by itself, so the scale is re-applied once pages are initialised, on
 * every `zoom` change and whenever the container's outer size changes. The outer size includes
 * scrollbars, so a scrollbar toggled by the fit itself does not trigger another fit. Each `data`
 * gets its own viewer, torn down with the document.
 */
export function PdfPages({ data, zoom, onPageCount, onPageChange, onError }: PdfPagesProps) {
  const container = useRef<HTMLDivElement>(null);
  const zoomRef = useRef(zoom);
  const applyScale = useRef<(() => void) | null>(null);
  const callbacks = useRef({ onPageCount, onPageChange, onError });

  useEffect(() => {
    callbacks.current = { onPageCount, onPageChange, onError };
  });

  useEffect(() => {
    const element = container.current!;
    let active = true;
    const controller = new AbortController();
    const eventBus = new EventBus();
    // `abortSignal` is read by PDFViewer but missing from its type declarations.
    const options = {
      container: element,
      viewer: element.firstElementChild as HTMLDivElement,
      eventBus,
      textLayerMode: 0,
      annotationMode: AnnotationMode.DISABLE,
      removePageBorders: true,
      abortSignal: controller.signal,
    };
    const viewer = new PDFViewer(options);

    let fitted = "";
    const size = () => `${element.offsetWidth}x${element.offsetHeight}`;
    const apply = () => {
      fitted = size();
      viewer.currentScaleValue = "page-fit";
      viewer.currentScale = viewer.currentScale * zoomRef.current;
    };

    eventBus.on("pagesinit", () => {
      if (!active) return;
      applyScale.current = apply;
      apply();
    });
    eventBus.on("pagechanging", ({ pageNumber }: { pageNumber: number }) => {
      if (active) callbacks.current.onPageChange(pageNumber);
    });
    eventBus.on("pagerendered", ({ error }: { error?: Error }) => {
      if (active && error) callbacks.current.onError(error.message);
    });

    const resize = new ResizeObserver(() => {
      if (applyScale.current === apply && size() !== fitted) apply();
    });
    resize.observe(element);

    // pdf.js transfers the buffer it is given to its worker, so it gets a copy.
    const task = openPdf(new Uint8Array(data.slice(0)));
    task.promise
      .then((doc) => {
        if (!active) return;
        if (doc.numPages === 0) {
          callbacks.current.onError("empty document");
          return;
        }
        callbacks.current.onPageCount(doc.numPages);
        callbacks.current.onPageChange(1);
        viewer.setDocument(doc);
      })
      .catch((error: Error) => {
        if (active) callbacks.current.onError(error.message);
      });

    return () => {
      active = false;
      applyScale.current = null;
      resize.disconnect();
      viewer.setDocument(null);
      controller.abort();
      void task.destroy();
    };
  }, [data]);

  useEffect(() => {
    zoomRef.current = zoom;
    applyScale.current?.();
  }, [zoom]);

  return (
    <div ref={container} className="scrollbar-thin absolute inset-0 overflow-auto">
      <div className="pdfViewer" />
    </div>
  );
}
