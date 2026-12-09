import type { ReactNode } from "react";
import { DownloadIcon, ZoomInIcon, ZoomOutIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

/** Zoom stops the buttons step through, as fractions (1 = fit). */
const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2];

const nextZoom = (zoom: number) => ZOOM_STEPS.find((step) => step > zoom) ?? zoom;
const previousZoom = (zoom: number) => [...ZOOM_STEPS].reverse().find((step) => step < zoom) ?? zoom;

interface PreviewToolbarProps {
  filename: string;
  page: number;
  pageCount: number;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  /** Shows Download when set. */
  onDownload?: () => void;
  /** Shown after the filename. */
  children?: ReactNode;
}

/** The bar above the PDF: the filename, then the page indicator, zoom and Download. */
export function PreviewToolbar({ filename, page, pageCount, zoom, onZoomChange, onDownload, children }: PreviewToolbarProps) {
  return (
    <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b bg-card px-3">
      <div className="flex min-w-0 items-center gap-2">
        <span className="truncate text-sm font-medium">{filename}</span>
        {children}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className="font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums" aria-label={`Page ${page} of ${pageCount}`}>
          {page} / {pageCount}
        </span>
        <Separator orientation="vertical" className="data-[orientation=vertical]:h-4" />
        <div className="flex items-center gap-0.5">
          <Button variant="ghost" size="icon-sm" aria-label="Zoom out" disabled={zoom <= ZOOM_STEPS[0]} onClick={() => onZoomChange(previousZoom(zoom))}>
            <ZoomOutIcon />
          </Button>
          <span className="min-w-[42px] text-center text-xs text-muted-foreground tabular-nums">{Math.round(zoom * 100)}%</span>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Zoom in"
            disabled={zoom >= ZOOM_STEPS[ZOOM_STEPS.length - 1]}
            onClick={() => onZoomChange(nextZoom(zoom))}
          >
            <ZoomInIcon />
          </Button>
        </div>
        {onDownload && (
          <Button variant="ghost" size="icon-sm" aria-label="Download" onClick={onDownload}>
            <DownloadIcon />
          </Button>
        )}
      </div>
    </div>
  );
}
