import type { Metadata } from 'next';
import { PageTransition } from '@/components/motion/PageTransition';
import { Reveal, RevealItem, RevealText } from '@/components/motion/Reveal';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { ReferralCatcher } from '@/components/marketing/ReferralCatcher';
import { Hero } from '@/components/marketing/Hero';
import { Story } from '@/components/marketing/Story';
import { Gallery } from '@/components/marketing/Gallery';
import { FactsMarquee, TemplateShowcase, Features, PricingTeaser, Plans, Faq, FinalCta } from '@/components/marketing/Sections';
import { pricingPageMessages, templatesPageMessages } from '@/components/marketing/pageMessages';
import { getUser } from '@/lib/auth/session';
import { alternates, type Locale } from '@/lib/i18n';
import { DOC_FONTS_HREF } from '@/templates/tokens';

/* Marketing pages shared by the two sites: app/(it)/(marketing) and
   app/en/(marketing) only pick the locale. */

export async function MarketingLayout({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const user = await getUser();
  return (
    <>
      <ReferralCatcher />
      <SiteHeader signedIn={Boolean(user)} />
      {children}
      <SiteFooter locale={locale} />
    </>
  );
}

/* ── Home ──────────────────────────────────────────────────────────────── */

export const homeMetadata = (locale: Locale): Metadata => ({ alternates: alternates('home', locale) });

export function HomeView() {
  return (
    <PageTransition>
      <link rel="stylesheet" href={DOC_FONTS_HREF} precedence="default" />
      <main>
        <Hero />
        <FactsMarquee />
        <Story />
        <TemplateShowcase />
        <Features />
        <PricingTeaser />
        <Faq />
        <FinalCta />
      </main>
    </PageTransition>
  );
}

/* ── Pricing ───────────────────────────────────────────────────────────── */

export const pricingMetadata = (locale: Locale): Metadata => ({
  title: pricingPageMessages[locale].metaTitle,
  description: pricingPageMessages[locale].metaDescription,
  alternates: alternates('pricing', locale),
});

const STEP_BARS = ['bg-cobalt', 'bg-saffron', 'bg-teal'];

export function PricingView({ locale }: { locale: Locale }) {
  const m = pricingPageMessages[locale];
  return (
    <PageTransition>
      <main>
        <section className="relative overflow-hidden bg-cloud">
          <div aria-hidden className="pointer-events-none absolute -left-24 top-28 size-64 rounded-full bg-saffron-soft" />
          <div aria-hidden className="pointer-events-none absolute -right-16 top-56 size-40 rotate-12 rounded-[2.5rem] bg-teal-soft" />
          <div className="relative mx-auto max-w-7xl px-6 pb-28 pt-40 md:pt-48">
            <h1 className="mx-auto max-w-4xl text-center text-[clamp(2.8rem,7vw,6rem)] font-bold leading-[0.95] tracking-[-0.045em]">
              <RevealText text={m.title} />
            </h1>
            <Reveal delay={0.3}>
              <p className="mx-auto mt-8 max-w-xl text-center font-body text-lg leading-relaxed text-mute">
                {m.lead}
              </p>
            </Reveal>
            <Plans className="mt-16 grid gap-5 md:grid-cols-3" stagger={0.1} delay={0.2} />
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-6 py-28 md:py-36">
          <div className="grid gap-14 md:grid-cols-[0.9fr_1.1fr]">
            <h2 className="text-[clamp(2.2rem,4.6vw,3.8rem)] font-bold leading-[1] tracking-[-0.04em]">
              <RevealText text={m.freeTitle} />
            </h2>
            <Reveal className="space-y-5 font-body text-lg leading-relaxed text-ink-2" stagger={0.08}>
              {m.free.map((f) => (
                <RevealItem key={f}><p>{f}</p></RevealItem>
              ))}
            </Reveal>
          </div>

          <Reveal className="mt-28 grid gap-5 md:grid-cols-3" stagger={0.12}>
            {m.steps.map(([t, d], i) => (
              <RevealItem key={t}>
                <div className="relative h-full overflow-hidden rounded-3xl bg-ink p-8 text-white">
                  <span className={`block h-1.5 w-12 rounded-full ${STEP_BARS[i]}`} />
                  <h3 className="mt-8 text-2xl font-bold tracking-[-0.02em]">{t}</h3>
                  <p className="mt-3 font-body text-[15px] leading-relaxed text-white/65">{d}</p>
                </div>
              </RevealItem>
            ))}
          </Reveal>
        </section>

        <div className="bg-cloud">
          <Faq items={m.faq} title={m.faqTitle} />
        </div>
        <FinalCta />
      </main>
    </PageTransition>
  );
}

/* ── Templates gallery ─────────────────────────────────────────────────── */

export const templatesMetadata = (locale: Locale): Metadata => ({
  title: templatesPageMessages[locale].metaTitle,
  description: templatesPageMessages[locale].metaDescription,
  alternates: alternates('templates', locale),
});

/** ?filtro= on the Italian site, ?filter= on the English one (both accepted). */
export type TemplatesParams = { filtro?: string; filter?: string };

export function TemplatesView({ locale, params }: { locale: Locale; params: TemplatesParams }) {
  const m = templatesPageMessages[locale];
  return (
    <PageTransition>
      <link rel="stylesheet" href={DOC_FONTS_HREF} precedence="default" />
      <main>
        <section className="relative overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 size-[520px] rounded-full bg-cobalt-soft" />
          <div aria-hidden className="pointer-events-none absolute right-[18%] top-48 size-24 rotate-12 rounded-3xl bg-saffron" />
          <div aria-hidden className="pointer-events-none absolute right-[6%] top-[22rem] size-14 rounded-full bg-coral" />
          <div className="relative mx-auto max-w-7xl px-6 pb-16 pt-40 md:pt-48">
            <h1 className="max-w-4xl text-[clamp(2.8rem,7vw,6rem)] font-bold leading-[0.95] tracking-[-0.045em]">
              <RevealText text={m.title} />
            </h1>
            <Reveal delay={0.3}>
              <p className="mt-8 max-w-xl font-body text-lg leading-relaxed text-mute">
                {m.lead}
              </p>
            </Reveal>
          </div>
        </section>
        <section className="mx-auto max-w-7xl px-6 pb-32">
          <Gallery initial={params.filtro ?? params.filter ?? ''} />
        </section>
        <FinalCta />
      </main>
    </PageTransition>
  );
}
