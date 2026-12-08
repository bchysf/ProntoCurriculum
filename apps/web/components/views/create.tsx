import type { Metadata } from 'next';
import { PageTransition } from '@/components/motion/PageTransition';
import { Wizard } from '@/components/onboarding/Wizard';
import { getUser } from '@/lib/auth/session';
import { getProfile, me } from '@/lib/profile/repo';
import { alternates, type Locale } from '@/lib/i18n';
import { DOC_FONTS_HREF } from '@/templates/tokens';

const META = {
  it: { title: 'Crea il tuo CV', description: 'Parti dal tuo profilo, importa il CV che hai già o comincia da zero: scegli il modello e scarica un PDF pronto da inviare.' },
  en: { title: 'Create your CV', description: 'Start from your profile, import the CV you already have or begin from scratch: pick a template and download a PDF ready to send.' },
} as const;

export const createMetadata = (locale: Locale): Metadata => ({ ...META[locale], alternates: alternates('create', locale) });

/** Query names on each site: ?modello=&colore=&riprendi=1 and ?template=&color=&resume=1 (both accepted everywhere). */
export type CreateParams = { modello?: string; colore?: string; riprendi?: string; template?: string; color?: string; resume?: string };

export async function CreateView({ locale, params }: { locale: Locale; params: CreateParams }) {
  const user = await getUser();
  // The account's profile and target country, when there is an account row yet.
  const account = user && (await getProfile(user.id)) ? await me(user.id) : null;
  return (
    <PageTransition>
      <link rel="stylesheet" href={DOC_FONTS_HREF} precedence="default" />
      <Wizard
        signedIn={Boolean(user)}
        email={account?.email ?? user?.email ?? ''}
        profile={account?.profile ?? null}
        targetCountry={account?.targetCountry ?? null}
        initialTemplate={params.modello ?? params.template}
        initialAccent={params.colore ?? params.color}
        resume={(params.riprendi ?? params.resume) === '1'}
      />
    </PageTransition>
  );
}
