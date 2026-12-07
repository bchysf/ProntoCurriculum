import { PageTransition } from '@/components/motion/PageTransition';
import { Hero } from '@/components/marketing/Hero';
import { Story } from '@/components/marketing/Story';
import { FactsMarquee, TemplateShowcase, Features, PricingTeaser, Faq, FinalCta } from '@/components/marketing/Sections';
import { DOC_FONTS_HREF } from '@/templates/tokens';

export default function Home() {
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
