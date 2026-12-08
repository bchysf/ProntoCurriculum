import type { Locale } from '@/lib/i18n/config';
import { normaliseResume } from '@/lib/resume/normalise';
import type { ResumeData } from '@/lib/resume/schema';

/* Sample people used by the gallery, the landing pages and template
   thumbnails, one per site. Fictional; numbers are plausible, not
   impressive-for-show. Written natively in each language, not translated. */

export const SAMPLE: ResumeData = normaliseResume({
  lang: 'IT',
  personal: {
    firstName: 'Giulia',
    lastName: 'Ferraro',
    title: 'Marketing Manager',
    email: 'giulia.ferraro@email.it',
    phone: '+39 347 555 0182',
    city: 'Milano',
    linkedin: 'linkedin.com/in/giuliaferraro',
    photo: '/sample/giulia.svg',
    birthDate: '14/03/1990',
    nationality: 'Italiana',
  },
  summary:
    'Marketing manager con 9 anni di esperienza nel retail e nel food. Ho guidato il passaggio al digitale di due marchi nazionali, gestendo budget fino a 1,2 milioni di euro e team di 6 persone. Lavoro bene dove servono dati, tempi stretti e reparti che devono parlarsi.',
  experience: [
    {
      id: 'e1', role: 'Marketing Manager', company: 'Gruppo Alimentare Brera', city: 'Milano', from: '03/2021', to: '', current: true,
      description: [
        '- Guido un team di 6 persone tra brand, performance e contenuti',
        '- Riprogettato il piano media: costo per acquisizione ridotto del 22% in 12 mesi',
        '- Lanciato l’e-commerce diretto, oggi l’11% del fatturato del canale retail',
        '- Coordino agenzie creative e media con un budget annuo di 1,2 milioni di euro',
      ].join('\n'),
    },
    {
      id: 'e2', role: 'Senior Brand Specialist', company: 'Casa Moda Italia', city: 'Bologna', from: '06/2018', to: '02/2021', current: false,
      description: [
        '- Responsabile di 3 linee prodotto e del calendario lanci stagionale',
        '- Introdotto test A/B sulle campagne email: tasso di apertura dal 18% al 27%',
        '- Gestito il rapporto con 40 punti vendita per le attivazioni in negozio',
      ].join('\n'),
    },
    {
      id: 'e3', role: 'Marketing Specialist', company: 'Studio Lumen', city: 'Bologna', from: '09/2015', to: '05/2018', current: false,
      description: [
        '- Piani editoriali e campagne social per 12 clienti del settore food e retail',
        '- Report mensili di performance con Google Analytics e Looker Studio',
      ].join('\n'),
    },
  ],
  education: [
    { id: 'd1', degree: 'Laurea magistrale in Marketing e Comunicazione', institution: 'Università di Bologna', city: 'Bologna', from: '2013', to: '2015', current: false, grade: '110/110' },
    { id: 'd2', degree: 'Laurea triennale in Economia', institution: 'Università di Parma', city: 'Parma', from: '2010', to: '2013', current: false },
  ],
  skillGroups: [
    { id: 's1', name: '', skills: ['Strategia di marca', 'Performance marketing', 'Google Ads', 'Meta Ads', 'GA4', 'Looker Studio', 'E-commerce', 'Gestione budget', 'Leadership di team'] },
  ],
  languages: [
    { id: 'l1', name: 'Italiano', level: 'native' },
    { id: 'l2', name: 'Inglese', level: 'C1' },
    { id: 'l3', name: 'Spagnolo', level: 'B1' },
  ],
  certifications: [
    { id: 'c1', name: 'Google Ads Search Certification', issuer: 'Google', date: '2023' },
  ],
  meta: { level: 'senior', country: 'it' },
});

export const SAMPLE_EN: ResumeData = normaliseResume({
  lang: 'EN',
  personal: {
    firstName: 'Emily',
    lastName: 'Carter',
    title: 'Marketing Manager',
    email: 'emily.carter@email.co.uk',
    phone: '+44 7700 900418',
    city: 'Manchester',
    linkedin: 'linkedin.com/in/emilycarter',
    photo: '/sample/giulia.svg',
  },
  summary:
    'Marketing manager with nine years in retail and consumer goods. I led the move to digital for two national brands, running budgets of up to £1m and a team of six. At my best where data, tight deadlines and several departments meet.',
  experience: [
    {
      id: 'e1', role: 'Marketing Manager', company: 'Northgate Foods', city: 'Manchester', from: '03/2021', to: '', current: true,
      description: [
        '- Lead a team of 6 across brand, performance and content',
        '- Rebuilt the media plan, cutting cost per acquisition by 22% in 12 months',
        '- Launched direct-to-consumer online sales, now 11% of retail channel revenue',
        '- Manage creative and media agencies on an annual budget of £1m',
      ].join('\n'),
    },
    {
      id: 'e2', role: 'Senior Brand Executive', company: 'Hartley & Shaw', city: 'Leeds', from: '06/2018', to: '02/2021', current: false,
      description: [
        '- Owned 3 product lines and the seasonal launch calendar',
        '- Introduced A/B testing on email campaigns, lifting open rates from 18% to 27%',
        '- Ran in-store activations with 40 retail partners',
      ].join('\n'),
    },
    {
      id: 'e3', role: 'Marketing Executive', company: 'Lumen Studio', city: 'Leeds', from: '09/2015', to: '05/2018', current: false,
      description: [
        '- Content plans and social campaigns for 12 food and retail clients',
        '- Monthly performance reporting in Google Analytics and Looker Studio',
      ].join('\n'),
    },
  ],
  education: [
    { id: 'd1', degree: 'MSc Marketing', institution: 'University of Leeds', city: 'Leeds', from: '2014', to: '2015', current: false, grade: 'Distinction' },
    { id: 'd2', degree: 'BA (Hons) Business Management', institution: 'University of Sheffield', city: 'Sheffield', from: '2011', to: '2014', current: false, grade: '2:1' },
  ],
  skillGroups: [
    { id: 's1', name: '', skills: ['Brand strategy', 'Performance marketing', 'Google Ads', 'Meta Ads', 'GA4', 'Looker Studio', 'E-commerce', 'Budget management', 'Team leadership'] },
  ],
  languages: [
    { id: 'l1', name: 'English', level: 'native' },
    { id: 'l2', name: 'French', level: 'B2' },
  ],
  certifications: [
    { id: 'c1', name: 'Google Ads Search Certification', issuer: 'Google', date: '2023' },
  ],
  privacyClause: false,
  meta: { level: 'senior', country: 'gb' },
});

export const sampleFor = (locale: Locale) => (locale === 'en' ? SAMPLE_EN : SAMPLE);
