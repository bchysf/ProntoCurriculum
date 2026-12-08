'use client';

import { memo } from 'react';
import { ScaledDocument } from './ScaledDocument';
import { sampleFor } from '@/templates/sample';
import { useLocale } from '@/lib/i18n/client';
import { defaultDesign, type Accent, type ResumeData } from '@/lib/resume/schema';
import { getTemplate } from '@/templates/registry';
import { cn } from '@/lib/cn';

/** First page of a template filled with the sample CV of the page language (or given data). */
export const TemplateThumb = memo(function TemplateThumb({
  id, accent, data, className,
}: { id: string; accent?: Accent; data?: ResumeData; className?: string }) {
  const fallback = sampleFor(useLocale());
  const t = getTemplate(id);
  return (
    <div className={cn('overflow-hidden rounded-[6px] bg-white', className)} style={{ aspectRatio: '794 / 1123' }}>
      <ScaledDocument data={data ?? fallback} design={{ ...defaultDesign(), template: t.id, ...t.defaults, ...(accent ? { accent } : {}) }} firstPageOnly />
    </div>
  );
});
