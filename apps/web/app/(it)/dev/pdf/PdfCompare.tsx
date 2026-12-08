'use client';

import { useEffect, useRef, useState } from 'react';
import { TEMPLATES } from '@/templates/registry';
import { SAMPLE } from '@/templates/sample';
import { defaultDesign } from '@/lib/resume/schema';
import { ScaledDocument } from '@/components/cv/ScaledDocument';
import { DOC_FONTS_HREF } from '@/templates/tokens';

export function PdfCompare() {
  const [tpl, setTpl] = useState('aurora');
  const holder = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
      const buf = await (await fetch(`/api/dev/pdf?template=${tpl}`)).arrayBuffer();
      const doc = await pdfjs.getDocument({ data: buf }).promise;
      if (cancelled || !holder.current) return;
      holder.current.innerHTML = '';
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const vp = page.getViewport({ scale: 1.5 });
        const c = document.createElement('canvas');
        c.width = vp.width; c.height = vp.height;
        c.style.width = '100%'; c.style.marginBottom = '24px'; c.style.boxShadow = '0 8px 30px -10px rgb(0 0 0 / .3)';
        holder.current.appendChild(c);
        await page.render({ canvas: c, canvasContext: c.getContext('2d')!, viewport: vp }).promise;
      }
      holder.current.dataset.done = String(doc.numPages);
    })();
    return () => { cancelled = true; };
  }, [tpl]);
  const t = TEMPLATES.find((x) => x.id === tpl)!;
  return (
    <main className="bg-cloud p-6">
      <link rel="stylesheet" href={DOC_FONTS_HREF} precedence="default" />
      <div className="mb-4 flex flex-wrap gap-2">
        {TEMPLATES.map((x) => (
          <button key={x.id} id={`t-${x.id}`} onClick={() => setTpl(x.id)} className={`rounded-full px-3 py-1 text-sm ${x.id === tpl ? 'bg-ink text-white' : 'bg-white'}`}>{x.name}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-6">
        <div><p className="mb-2 font-bold">Anteprima</p><ScaledDocument className="[&_.cv-page]:shadow-paper" data={SAMPLE} design={{ ...defaultDesign(), template: t.id, ...t.defaults }} /></div>
        <div><p className="mb-2 font-bold">PDF</p><div ref={holder} id="pdf-holder" /></div>
      </div>
    </main>
  );
}
