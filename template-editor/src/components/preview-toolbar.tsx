import { DownloadIcon, ZoomInIcon, ZoomOutIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import type { PageSize } from "@/starters";

/** Zoom stops the buttons step through, as fractions (1 = fit). */
const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const PAGE_SIZES: PageSize[] = ["A4", "A5", "Letter", "Legal"];

const nextZoom = (zoom: number) => ZOOM_STEPS.find((step) => step > zoom) ?? zoom;
const previousZoom = (zoom: number) => [...ZOOM_STEPS].reverse().find((step) => step < zoom) ?? zoom;

interface PreviewToolbarProps {
  filename: string;
  page: number;
  pageCount: number;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  pageSize: PageSize;
  onPageSizeChange: (size: PageSize) => void;
  /** Shows Download when set. */
  onDownload?: () => void;
}

/** The bar above the PDF: the filename, then the page indicator, zoom, the paper size and Download. */
export function PreviewToolbar({ filename, page, pageCount, zoom, onZoomChange, pageSize, onPageSizeChange, onDownload }: PreviewToolbarProps) {
  return (
    <div className="flex h-10 shrink-0 items-center justify-between gap-3 border-b bg-card px-3">
      <span className="truncate text-sm font-medium">{filename}</span>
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
        <Select value={pageSize} onValueChange={(value) => onPageSizeChange(value as PageSize)}>
          <SelectTrigger size="sm" aria-label="Paper size" className="h-7 data-[size=sm]:h-7">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAGE_SIZES.map((size) => (
              <SelectItem key={size} value={size}>
                {size}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {onDownload && (
          <Button variant="ghost" size="icon-sm" aria-label="Download" onClick={onDownload}>
            <DownloadIcon />
          </Button>
        )}
      </div>
    </div>
  );
}
