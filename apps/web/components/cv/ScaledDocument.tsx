'use client';

import { useEffect, useRef, useState } from 'react';
import { CvDocument, type DocumentProps } from '@/templates/Document';
import { PAGE_W } from '@/templates/tokens';

/** Renders the CV at real page size and scales it to the container width. */
export function ScaledDocument({ className, ...props }: DocumentProps & { className?: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [h, setH] = useState(0);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setScale(el.clientWidth / PAGE_W);
      if (inner.current) setH(inner.current.offsetHeight);
    });
    ro.observe(el);
    if (inner.current) ro.observe(inner.current);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={wrap} className={className} style={{ height: scale ? h * scale : undefined, position: 'relative' }}>
      <div ref={inner} style={{ width: PAGE_W, transform: `scale(${scale})`, transformOrigin: 'top left', opacity: scale ? 1 : 0 }}>
        <CvDocument {...props} />
      </div>
    </div>
  );
}
