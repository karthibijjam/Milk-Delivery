import React, { useEffect, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfCanvasPreviewProps {
  blobUrl: string;
}

export const PdfCanvasPreview: React.FC<PdfCanvasPreviewProps> = ({ blobUrl }) => {
  const [pageImages, setPageImages] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setPageImages([]);

    async function renderPages() {
      try {
        const res = await fetch(blobUrl);
        const buffer = await res.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;

        const images: string[] = [];
        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          if (cancelled) return;
          const page = await pdf.getPage(pageNum);
          const viewport = page.getViewport({ scale: 1.8 });
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;

          canvas.width = viewport.width;
          canvas.height = viewport.height;
          await page.render({ canvasContext: ctx, canvas, viewport }).promise;
          images.push(canvas.toDataURL('image/png'));
        }

        if (!cancelled) {
          setPageImages(images);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to render PDF preview');
          setLoading(false);
        }
      }
    }

    renderPages();
    return () => {
      cancelled = true;
    };
  }, [blobUrl]);

  if (loading) {
    return (
      <div className="w-full h-[320px] rounded-xl border border-slate-200 bg-slate-50 flex flex-col items-center justify-center gap-2 text-slate-500 text-[13px] font-medium">
        <div className="w-6 h-6 border-2 border-[#16A34A] border-t-transparent rounded-full animate-spin" />
        <span>Rendering PDF preview...</span>
      </div>
    );
  }

  if (error || pageImages.length === 0) {
    return (
      <div className="w-full rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-[13px] text-slate-500">
        {error || 'Preview unavailable. Tap Download to open or share the PDF.'}
      </div>
    );
  }

  return (
    <div className="w-full max-h-[480px] overflow-y-auto rounded-xl border border-slate-200 bg-slate-100 p-2 space-y-2">
      {pageImages.map((src, idx) => (
        <div key={idx} className="bg-white rounded-lg shadow-sm overflow-hidden">
          <img
            src={src}
            alt={`PDF Page ${idx + 1}`}
            className="w-full h-auto block"
          />
        </div>
      ))}
    </div>
  );
};
