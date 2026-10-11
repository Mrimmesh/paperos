import { useEffect, useRef, useState } from "react";
import { GlobalWorkerOptions, getDocument } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerUrl;

export default function PdfPreview({ source }: { source: string | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pageCount, setPageCount] = useState<number | null>(null);

  useEffect(() => {
    if (!source || !canvas.current) return;

    let cancelled = false;
    setError(null);
    setPageCount(null);
    const loadingTask = getDocument({ url: source });

    void loadingTask.promise
      .then(async (document) => {
        if (cancelled || !canvas.current) return;
        const page = await document.getPage(1);
        if (cancelled || !canvas.current) return;

        const parentWidth = canvas.current.parentElement?.clientWidth ?? 620;
        const baseViewport = page.getViewport({ scale: 1 });
        const scale = Math.min(1.5, Math.max(0.5, (parentWidth - 32) / baseViewport.width));
        const viewport = page.getViewport({ scale });
        const context = canvas.current.getContext("2d");
        if (!context) throw new Error("PDF canvas is unavailable.");

        canvas.current.width = Math.ceil(viewport.width);
        canvas.current.height = Math.ceil(viewport.height);
        await page.render({ canvas: canvas.current, canvasContext: context, viewport }).promise;
        if (!cancelled) setPageCount(document.numPages);
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : "The compiled PDF could not be rendered.");
        }
      });

    return () => {
      cancelled = true;
      void loadingTask.destroy();
    };
  }, [source]);

  if (!source) return null;
  if (error) return <div className="pdf-render-error" role="alert">{error}</div>;

  return (
    <div className="compiled-pdf">
      <canvas ref={canvas} aria-label="First page of compiled PDF" />
      {pageCount !== null && (
        <span className="compiled-page-count">Page 1 of {pageCount}</span>
      )}
    </div>
  );
}
