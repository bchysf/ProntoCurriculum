import type { LegalDoc } from '@/content/legal';
import type { Locale } from '@/lib/i18n/config';

const UPDATED_LABEL: Record<Locale, string> = { it: 'Ultimo aggiornamento', en: 'Last updated' };

/** Long-form layout shared by the privacy, terms and cookie pages of both sites. */
export function LegalPage({ doc, locale = 'it' }: { doc: LegalDoc; locale?: Locale }) {
  return (
    <main className="px-5 pt-36 pb-28 sm:px-8">
      <article className="mx-auto max-w-3xl">
        <h1 className="text-[clamp(2.4rem,5vw,4rem)] leading-[1.05] font-bold tracking-[-0.04em] text-ink">
          {doc.title}
        </h1>
        <p className="mt-6 text-mute">{UPDATED_LABEL[locale]}: {doc.updated}</p>

        <div className="mt-16 space-y-14 font-body text-[17px] leading-relaxed text-ink-2">
          {doc.sections.map((s) => (
            <section key={s.heading}>
              <h2 className="font-sans text-2xl font-bold tracking-[-0.02em] text-ink">{s.heading}</h2>
              <div className="mt-5 space-y-4">
                {s.paragraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
                {s.list && (
                  <ul className="list-disc space-y-2 pl-6 marker:text-mute">
                    {s.list.map((item, i) =>
                      typeof item === 'string' ? (
                        <li key={i}>{item}</li>
                      ) : (
                        <li key={i}>
                          <strong className="font-semibold text-ink">{item.lead}</strong> {item.text}
                        </li>
                      ),
                    )}
                  </ul>
                )}
                {s.after?.map((p, i) => (
                  <p key={`a${i}`}>{p}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </article>
    </main>
  );
}
