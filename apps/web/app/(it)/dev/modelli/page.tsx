import { TEMPLATES } from '@/templates/registry';
import { SAMPLE } from '@/templates/sample';
import { defaultDesign } from '@/lib/resume/schema';
import { ScaledDocument } from '@/components/cv/ScaledDocument';
import { DOC_FONTS_HREF } from '@/templates/tokens';

export const metadata = { robots: { index: false } };

// Dev-only grid of every template with the sample CV.
export default function Dev() {
  return (
    <main className="bg-cloud p-8">
      <link rel="stylesheet" href={DOC_FONTS_HREF} precedence="default" />
      <div className="grid grid-cols-6 gap-5">
        {TEMPLATES.map((t) => (
          <div key={t.id}>
            <p className="mb-2 font-bold">{t.name} <span className="font-normal text-mute">{t.id}</span></p>
            <ScaledDocument className="[&_.cv-page]:shadow-paper" data={SAMPLE} design={{ ...defaultDesign(), template: t.id, ...t.defaults }} />
          </div>
        ))}
      </div>
    </main>
  );
}
