'use client';

import { useCallback, useRef } from 'react';
import { CvDocument } from '@/templates/Document';
import type { Design, ResumeData } from '@/lib/resume/schema';

/** Marks itself ready once fonts are loaded and pagination has settled,
 *  which is what the PDF printer waits for. */
export function PrintView({ data, design, watermark }: { data: ResumeData; design: Design; watermark: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const onPaginate = useCallback(() => {
    clearTimeout(timer.current);
    // Pagination re-runs when fonts finish loading; wait for it to go quiet.
    timer.current = setTimeout(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((i) => (i.complete ? null : i.decode().catch(() => null))));
      requestAnimationFrame(() => requestAnimationFrame(() => ref.current?.setAttribute('data-print-ready', '1')));
    }, 150);
  }, []);
  return (
    <div ref={ref}>
      <CvDocument data={data} design={design} watermark={watermark} onPaginate={onPaginate} />
    </div>
  );
}
