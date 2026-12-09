import 'server-only';

import type { JobCountry } from '../types';
import * as adzuna from './adzuna';
import * as arbeitnow from './arbeitnow';
import * as ashby from './ashby';
import * as careerjet from './careerjet';
import * as greenhouse from './greenhouse';
import * as himalayas from './himalayas';
import * as jobicy from './jobicy';
import * as jooble from './jooble';
import * as lever from './lever';
import * as reed from './reed';
import * as remotive from './remotive';
import * as smartrecruiters from './smartrecruiters';
import * as usajobs from './usajobs';
import type { Provider } from './shared';

export type { Provider, ProviderInput } from './shared';

/** Every provider, employer sources first: when the same posting turns up on
    an ATS and an aggregator, the ATS copy is the better one to keep. */
export const PROVIDERS: readonly Provider[] = [
  greenhouse, lever, ashby, smartrecruiters, usajobs, adzuna, careerjet, jooble, reed, himalayas, jobicy, remotive, arbeitnow,
];

/** Sources whose URL is the employer's own application page. */
export const EMPLOYER_SOURCES = new Set<string>([greenhouse.name, lever.name, ashby.name, smartrecruiters.name, usajobs.name]);

export function providersFor(country: JobCountry): Provider[] {
  return PROVIDERS.filter((p) => p.countries.includes(country));
}

/** Starts loading the ATS boards in the background (30-minute cache). */
export function warmProviders(): void {
  greenhouse.warm();
  lever.warm();
  ashby.warm();
}
