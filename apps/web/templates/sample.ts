import { ResumeDataSchema, type ResumeData } from '@/lib/resume/schema';

/* Sample person used by the gallery, the landing page and template
   thumbnails. Fictional; numbers are plausible, not impressive-for-show. */
export const SAMPLE: ResumeData = ResumeDataSchema.parse({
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
      id: 'e1', role: 'Marketing Manager', company: 'Gruppo Alimentare Brera', city: 'Milano', from: '03/2021', to: '',
      description: [
        '- Guido un team di 6 persone tra brand, performance e contenuti',
        '- Riprogettato il piano media: costo per acquisizione ridotto del 22% in 12 mesi',
        '- Lanciato l’e-commerce diretto, oggi l’11% del fatturato del canale retail',
        '- Coordino agenzie creative e media con un budget annuo di 1,2 milioni di euro',
      ].join('\n'),
    },
    {
      id: 'e2', role: 'Senior Brand Specialist', company: 'Casa Moda Italia', city: 'Bologna', from: '06/2018', to: '02/2021',
      description: [
        '- Responsabile di 3 linee prodotto e del calendario lanci stagionale',
        '- Introdotto test A/B sulle campagne email: tasso di apertura dal 18% al 27%',
        '- Gestito il rapporto con 40 punti vendita per le attivazioni in negozio',
      ].join('\n'),
    },
    {
      id: 'e3', role: 'Marketing Specialist', company: 'Studio Lumen', city: 'Bologna', from: '09/2015', to: '05/2018',
      description: [
        '- Piani editoriali e campagne social per 12 clienti del settore food e retail',
        '- Report mensili di performance con Google Analytics e Looker Studio',
      ].join('\n'),
    },
  ],
  education: [
    { id: 'd1', degree: 'Laurea magistrale in Marketing e Comunicazione', institution: 'Università di Bologna', city: 'Bologna', from: '2013', to: '2015', grade: '110/110' },
    { id: 'd2', degree: 'Laurea triennale in Economia', institution: 'Università di Parma', city: 'Parma', from: '2010', to: '2013' },
  ],
  skills: ['Strategia di marca', 'Performance marketing', 'Google Ads', 'Meta Ads', 'GA4', 'Looker Studio', 'E-commerce', 'Gestione budget', 'Leadership di team'],
  languages: [
    { id: 'l1', name: 'Italiano', level: 'Madrelingua' },
    { id: 'l2', name: 'Inglese', level: 'C1' },
    { id: 'l3', name: 'Spagnolo', level: 'B1' },
  ],
  certifications: [
    { id: 'c1', name: 'Google Ads Search Certification', issuer: 'Google', date: '2023' },
  ],
});
