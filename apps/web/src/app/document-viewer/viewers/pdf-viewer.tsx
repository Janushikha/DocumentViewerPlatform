import { useEffect, useRef, useState } from 'react';
import type {
  PDFDocumentLoadingTask,
  PDFDocumentProxy,
  RenderTask,
} from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { ViewerProps } from '../viewer-registry';
import styles from '../document-viewer.module.css';

export function PdfViewer({ document, url, onLoad, onError }: ViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(1);

  useEffect(() => {
    let active = true;
    let task: PDFDocumentLoadingTask | undefined;

    async function loadPdf() {
      const { getDocument, GlobalWorkerOptions } = await import('pdfjs-dist');
      if (!active) {
        return;
      }
      GlobalWorkerOptions.workerSrc = workerUrl;
      task = getDocument({ url });
      const loaded = await task.promise;
      if (active) {
        setPdf(loaded);
      }
    }

    void loadPdf().catch(() => {
      if (active) {
        onError('Could not load the PDF preview.');
      }
    });
    return () => {
      active = false;
      void task?.destroy().catch(() => undefined);
    };
  }, [url, onError]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!pdf || !canvas) {
      return;
    }

    let active = true;
    let renderTask: RenderTask | undefined;

    async function renderPage(
      pdfDocument: PDFDocumentProxy,
      target: HTMLCanvasElement,
    ) {
      const page = await pdfDocument.getPage(pageNumber);
      if (!active) {
        return;
      }
      const viewport = page.getViewport({ scale: 1.5 });
      target.width = Math.ceil(viewport.width);
      target.height = Math.ceil(viewport.height);
      renderTask = page.render({ canvas: target, viewport });
      await renderTask.promise;
      if (active) {
        onLoad();
      }
    }

    void renderPage(pdf, canvas).catch(() => {
      if (active) {
        onError('Could not render the PDF page.');
      }
    });
    return () => {
      active = false;
      renderTask?.cancel();
    };
  }, [pdf, pageNumber, onLoad, onError]);

  return (
    <>
      {pdf && pdf.numPages > 1 && (
        <nav className={styles.pagination} aria-label="PDF pages">
          <button
            type="button"
            className={styles.button}
            disabled={pageNumber <= 1}
            onClick={() => setPageNumber((page) => Math.max(1, page - 1))}
          >
            Previous
          </button>
          <span>
            Page {pageNumber} of {pdf.numPages}
          </span>
          <button
            type="button"
            className={styles.button}
            disabled={pageNumber >= pdf.numPages}
            onClick={() =>
              setPageNumber((page) => Math.min(pdf.numPages, page + 1))
            }
          >
            Next
          </button>
        </nav>
      )}
      <canvas
        ref={canvasRef}
        className={styles.pdf}
        role="img"
        aria-label={`${document.title}, page ${pageNumber}`}
      />
    </>
  );
}
