import { GlobalWorkerOptions, getDocument } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerUrl;

/** Opens a PDF from its bytes with pdf.js. WebAssembly decoders are off, so pdf.js needs no `wasmUrl`. */
export function openPdf(data: Uint8Array) {
  return getDocument({ data, useWasm: false });
}

/** Saves `bytes` as `filename` through a temporary object URL. */
export function savePdf(filename: string, bytes: ArrayBuffer) {
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  // Long enough for the browser to start reading the blob after the click.
  setTimeout(() => URL.revokeObjectURL(url), 40000);
}
