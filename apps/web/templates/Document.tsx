'use client';

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { Design, ResumeData } from '@/lib/resume/schema';
import { LABELS } from './labels';
import { docVars, PAGE_H, PAGE_W } from './tokens';
import { getTemplate } from './registry';
import type { Block, Ctx, TemplateDef } from './engine';
import './templates.css';

type Plan = { main: string[]; side: string[] }[];

/** Greedy fill of one column. `first` is the height available on page 1,
 *  `rest` on every following page. keepWithNext blocks are never left
 *  stranded at the bottom of a page. */
function fill(blocks: Block[], heights: Map<string, number>, first: number, rest: number): string[][] {
  const pages: string[][] = [[]];
  let room = first;
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    const h = heights.get(b.key) ?? 0;
    // Height of this block plus every keepWithNext successor chained to it.
    let need = h;
    for (let j = i; blocks[j]?.keepWithNext && j + 1 < blocks.length; j++) need += heights.get(blocks[j + 1].key) ?? 0;
    const page = pages[pages.length - 1];
    if (need > room && page.length > 0) {
      pages.push([]);
      room = rest;
    }
    pages[pages.length - 1].push(b.key);
    room -= h;
  }
  return pages;
}

export type DocumentProps = {
  data: ResumeData;
  design: Design;
  /** Called with the page count every time pagination settles. */
  onPaginate?: (pages: number) => void;
  /** Watermark shown until the export is paid for (preview only). */
  watermark?: boolean;
  className?: string;
  /** Render only the first page (thumbnails, gallery). */
  firstPageOnly?: boolean;
};

export function CvDocument({ data, design, onPaginate, watermark, className, firstPageOnly }: DocumentProps) {
  const def = getTemplate(design.template);
  const ctx: Ctx = useMemo(() => ({ data, design, L: LABELS[data.lang] ?? LABELS.IT }), [data, design]);
  const { main, side = [] } = useMemo(() => def.blocks(ctx), [def, ctx]);
  const byKey = useMemo(() => new Map([...main, ...side].map((b) => [b.key, b])), [main, side]);

  const measureRef = useRef<HTMLDivElement>(null);
  const [plan, setPlan] = useState<Plan>(() => [{ main: main.map((b) => b.key), side: side.map((b) => b.key) }]);
  const [fontsTick, setFontsTick] = useState(0);

  // Text metrics change when web fonts arrive; measure again.
  useLayoutEffect(() => {
    let alive = true;
    document.fonts?.ready.then(() => alive && setFontsTick((t) => t + 1));
    const onLoad = () => alive && setFontsTick((t) => t + 1);
    document.fonts?.addEventListener?.('loadingdone', onLoad);
    return () => { alive = false; document.fonts?.removeEventListener?.('loadingdone', onLoad); };
  }, []);

  useLayoutEffect(() => {
    const root = measureRef.current;
    if (!root) return;
    // The preview may sit inside a CSS-scaled frame: divide the scale back out
    // so heights are in page px, exactly as Chromium lays them out for print.
    const scale = root.getBoundingClientRect().width / (root.offsetWidth || 1) || 1;
    const h = (el: Element) => el.getBoundingClientRect().height / scale;
    const heights = new Map<string, number>();
    root.querySelectorAll<HTMLElement>('[data-block]').forEach((el) => heights.set(el.dataset.block!, h(el)));
    const header = root.querySelector<HTMLElement>('[data-header]');
    const headerH = header ? h(header) : 0;
    const [pt, , pb] = def.pad;
    const ptFirst = def.padTopFirst ?? pt;
    // 2px of slack absorbs sub-pixel rounding differences between engines.
    const rest = PAGE_H - pt - pb - 2;
    const first = PAGE_H - ptFirst - pb - 2;
    const headerIn = def.headerIn ?? 'page';
    const mainPages = fill(main, heights, first - (headerIn === 'side' ? 0 : headerH), rest);
    const sidePages = side.length ? fill(side, heights, first - (headerIn === 'main' ? 0 : headerH), rest) : [[]];
    const n = Math.max(mainPages.length, sidePages.length);
    const next: Plan = Array.from({ length: n }, (_, i) => ({ main: mainPages[i] ?? [], side: sidePages[i] ?? [] }));
    setPlan((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    onPaginate?.(n);
  }, [main, side, def, fontsTick, onPaginate]);

  const vars = docVars(design);
  const pages = firstPageOnly ? plan.slice(0, 1) : plan;

  return (
    <div className={`cv-doc ${def.className} ${className ?? ''}`} style={vars} data-pages={plan.length}>
      {/* Measuring layer: same widths as a real page, unbounded height. */}
      <div ref={measureRef} aria-hidden className="cv-measure">
        <PageFrame def={def} ctx={ctx} page={0} pages={1} measuring>
          {{
            header: <div data-header className="hdr">{def.Header(ctx)}</div>,
            main: main.map((b) => <div key={b.key} data-block={b.key} className="blk">{b.node}</div>),
            side: side.map((b) => <div key={b.key} data-block={b.key} className="blk">{b.node}</div>),
          }}
        </PageFrame>
      </div>

      {pages.map((p, i) => (
        <PageFrame key={i} def={def} ctx={ctx} page={i} pages={plan.length} watermark={watermark}>
          {{
            header: i === 0 ? <div className="hdr">{def.Header(ctx)}</div> : null,
            main: p.main.map((k) => <div key={k} className="blk">{byKey.get(k)?.node}</div>),
            side: p.side.map((k) => <div key={k} className="blk">{byKey.get(k)?.node}</div>),
          }}
        </PageFrame>
      ))}
    </div>
  );
}

function PageFrame({
  def, ctx, page, pages, children, measuring, watermark,
}: {
  def: TemplateDef; ctx: Ctx; page: number; pages: number; measuring?: boolean; watermark?: boolean;
  children: { header: React.ReactNode; main: React.ReactNode; side: React.ReactNode };
}) {
  const [pt, pr, pb, pl] = def.pad;
  const style: CSSProperties = {
    width: PAGE_W,
    height: measuring ? 'auto' : PAGE_H,
    padding: `${page === 0 || measuring ? (def.padTopFirst ?? pt) : pt}px ${pr}px ${pb}px ${pl}px`,
  };
  const headerIn = def.headerIn ?? 'page';
  const sideCol = def.side && (
    <div className="col-side" style={{ width: def.side.width }}>
      {headerIn === 'side' && children.header}
      {children.side}
    </div>
  );
  return (
    <section className={`cv-page${page === 0 ? ' is-first' : ''}`} style={style} data-page={page + 1}>
      {def.Chrome && <def.Chrome ctx={ctx} page={page} pages={pages} />}
      {headerIn === 'page' && children.header}
      <div className="cols" style={{ gap: def.side?.gap ?? 0, flexDirection: def.side?.position === 'right' ? 'row' : 'row-reverse' }}>
        <div className="col-main">
          {headerIn === 'main' && children.header}
          {children.main}
        </div>
        {sideCol}
      </div>
      {watermark && !measuring && <div className="cv-watermark">ProntoCurriculum.it</div>}
    </section>
  );
}
