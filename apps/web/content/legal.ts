/* Legal texts (privacy, terms, cookie). Italian is the source language.
 * Ported from the old SPA (artifacts/pronto-curriculum/src/pages/Legal.tsx)
 * and updated to the current stack: Stripe one-off payments, Supabase auth
 * on EU servers, Resend for email, AI providers only on explicit request. */

export type LegalListItem = string | { lead: string; text: string };

export type LegalSection = {
  heading: string;
  paragraphs: string[];
  list?: LegalListItem[];
  /** Paragraphs rendered after the list. */
  after?: string[];
};

export type LegalDoc = {
  title: string;
  description: string;
  updated: string;
  sections: LegalSection[];
};

const CONTACT = 'privacy@prontocurriculum.it';
const UPDATED = '7 dicembre 2026';

export const privacy: LegalDoc = {
  title: 'Informativa sulla Privacy ai sensi del Regolamento UE 2016/679 (GDPR)',
  description:
    "Informativa sulla privacy di ProntoCurriculum ai sensi del Regolamento UE 2016/679 (GDPR): dati raccolti, finalità del trattamento e diritti dell'utente.",
  updated: UPDATED,
  sections: [
    {
      heading: '1. Titolare del Trattamento',
      paragraphs: [
        `Il Titolare del trattamento dei dati personali raccolti attraverso il sito ProntoCurriculum.it è ProntoCurriculum (di seguito "Titolare"). Per qualsiasi informazione, richiesta o esercizio dei diritti previsti dal GDPR, è possibile contattare il Titolare all'indirizzo email: ${CONTACT}.`,
      ],
    },
    {
      heading: '2. Tipologia di Dati Raccolti e Finalità',
      paragraphs: ['ProntoCurriculum raccoglie e tratta le seguenti categorie di dati personali:'],
      list: [
        {
          lead: 'Dati anagrafici e di contatto:',
          text: 'nome, cognome, indirizzo email, numero di telefono e città di residenza inseriti durante la creazione o compilazione del Curriculum Vitae.',
        },
        {
          lead: 'Dati professionali e di studio:',
          text: 'esperienze lavorative, titoli di studio, competenze tecniche e linguistiche inseriti nei template di CV o caricati tramite documenti PDF/Word.',
        },
        {
          lead: 'Dati di navigazione e tecnici:',
          text: 'indirizzo IP, tipo di browser, informazioni sul dispositivo e log di autenticazione.',
        },
        {
          lead: 'Dati di pagamento:',
          text: 'elaborati in modo sicuro esclusivamente dal provider di pagamento terzo (Stripe Inc.). Il Titolare non memorizza i numeri delle carte di credito.',
        },
      ],
      after: [
        "I dati sono trattati esclusivamente per le seguenti finalità: generazione, ottimizzazione, traduzione e salvataggio dei curriculum vitae degli utenti; gestione dell'account; invio delle email di servizio (ad esempio conferma dell'indirizzo email, accesso e ricevute di acquisto); adempimenti di legge e obblighi di sicurezza.",
      ],
    },
    {
      heading: '3. Base Giuridica del Trattamento',
      paragraphs: ['Il trattamento si fonda sulle seguenti basi giuridiche:'],
      list: [
        {
          lead: 'Esecuzione del contratto e di misure precontrattuali (Art. 6.1.b GDPR):',
          text: "fornitura dei servizi di creazione e ottimizzazione del CV richiesti dall'utente.",
        },
        {
          lead: 'Consenso (Art. 6.1.a GDPR):',
          text: "per l'utilizzo di cookie analitici opzionali e l'eventuale invio di comunicazioni di servizio non strettamente connesse al contratto.",
        },
        {
          lead: 'Legittimo interesse (Art. 6.1.f GDPR):',
          text: "per garantire la sicurezza informatica, prevenire frodi o abusi e mantenere l'infrastruttura di servizio.",
        },
      ],
    },
    {
      heading: "4. Utilizzo dell'Intelligenza Artificiale (AI)",
      paragraphs: [
        "Per fornire le funzionalità di analisi, scrittura, adattamento e traduzione del curriculum (come l'ottimizzazione ATS e la formulazione delle mansioni), ProntoCurriculum utilizza API di fornitori terzi di modelli di intelligenza artificiale (Groq, Google). Il testo del CV viene inviato a tali fornitori solo quando l'utente richiede espressamente una di queste funzionalità; la semplice compilazione, il salvataggio e il download del CV non comportano alcun invio.",
        "I dati trasmessi ai modelli AI sono strettamente limitati alle informazioni testuali necessarie all'elaborazione richiesta. I fornitori AI partner sono vincolati da accordi di trattamento dati conformi agli standard europei di sicurezza (DPA) che impediscono l'utilizzo dei dati personali dei singoli utenti per l'addestramento di modelli pubblici senza ulteriore consenso esplicito.",
      ],
    },
    {
      heading: '5. Conservazione e Condivisione dei Dati',
      paragraphs: [
        "I dati personali sono conservati su server protetti ad elevata sicurezza tecnica. Il database e il sistema di autenticazione sono gestiti tramite Supabase su server situati nell'Unione Europea. I CV salvati restano associati all'account dell'utente fino a sua esplicita richiesta di cancellazione. In assenza di un account registrato, i dati generati temporaneamente vengono rimossi al termine della sessione di navigazione salvo obblighi di legge.",
        'Per la fornitura del servizio i dati possono essere condivisi esclusivamente con i seguenti fornitori, nei limiti necessari alle rispettive funzioni:',
      ],
      list: [
        { lead: 'Supabase:', text: 'database e autenticazione degli utenti (server UE).' },
        { lead: 'Stripe Inc.:', text: 'elaborazione dei pagamenti.' },
        { lead: 'Resend:', text: 'invio delle email di servizio.' },
        {
          lead: 'Groq, Google:',
          text: "elaborazione del testo del CV, solo quando l'utente richiede una funzionalità AI.",
        },
      ],
    },
    {
      heading: "6. Diritti dell'Interessato",
      paragraphs: [
        "Ai sensi degli articoli dal 15 al 22 del GDPR, l'interessato ha il diritto in qualsiasi momento di:",
      ],
      list: [
        "Ottenere la conferma dell'esistenza dei propri dati e accedere al loro contenuto (Diritto di accesso).",
        "Richiedere l'aggiornamento o la correzione di dati inesatti (Diritto di rettifica).",
        "Richiedere la cancellazione completa dei propri dati e del proprio account (Diritto all'oblio).",
        'Limitare il trattamento o opporsi al trattamento per motivi legittimi.',
        'Ricevere i propri dati in un formato strutturato e leggibile (Diritto alla portabilità).',
      ],
      after: [
        `Per esercitare tali diritti o per qualsiasi richiesta in merito alla privacy, è sufficiente inviare un'email a: ${CONTACT}.`,
      ],
    },
  ],
};

export const terms: LegalDoc = {
  title: 'Termini e Condizioni di Servizio',
  description:
    'Termini e condizioni di servizio di ProntoCurriculum: regole di utilizzo della piattaforma, acquisti e responsabilità.',
  updated: UPDATED,
  sections: [
    {
      heading: '1. Oggetto del Servizio',
      paragraphs: [
        "I presenti Termini e Condizioni regolano l'utilizzo della piattaforma web ProntoCurriculum.it, uno strumento digitale progettato per assistere gli utenti nella creazione, ottimizzazione e traduzione di Curriculum Vitae e lettere di presentazione e nella gestione delle proprie candidature, tramite l'ausilio di modelli grafici professionali e tecnologie di intelligenza artificiale (AI).",
      ],
    },
    {
      heading: '2. Modalità di Utilizzo e Account',
      paragraphs: [
        "L'accesso alle funzionalità base (come la creazione di un primo CV) può essere effettuato gratuitamente. Per salvare, modificare nel tempo e accedere alle funzioni avanzate è necessaria la creazione di un account (via email o autenticazione federata come Google), gestito tramite Supabase. L'utente è responsabile della correttezza dei dati inseriti e della riservatezza delle proprie credenziali.",
      ],
    },
    {
      heading: '3. Prezzi e Pagamenti',
      paragraphs: [
        'Il primo download di un CV è gratuito. I download successivi sono disponibili tramite acquisti singoli, senza alcun abbonamento né rinnovo automatico:',
      ],
      list: ['1 CV: 1,99 €', '3 CV: 4,99 €'],
      after: [
        "Tutti i pagamenti sono gestiti e protetti dalla piattaforma terza Stripe Inc. L'addebito avviene una sola volta al momento dell'acquisto.",
      ],
    },
    {
      heading: '4. Proprietà Intellettuale',
      paragraphs: [
        "Il software, l'interfaccia utente, il design, il logo, i codici sorgente e i modelli grafici di ProntoCurriculum sono di proprietà esclusiva del Titolare o dei suoi licenzianti. L'utente mantiene la piena titolarità intellettuale su tutti i contenuti personali, i testi e le esperienze lavorative inserite all'interno del proprio curriculum.",
      ],
    },
    {
      heading: '5. Limitazione di Responsabilità',
      paragraphs: [
        `ProntoCurriculum fornisce suggerimenti di scrittura e valutazioni di compatibilità ATS sulla base di algoritmi ed elaborazioni AI. Il servizio è fornito "così com'è" ("as is"). Il Titolare non garantisce in alcun modo l'assunzione, l'ottenimento di colloqui di lavoro o il superamento infallibile di specifici filtri automatizzati di selezione, e non potrà essere ritenuto responsabile per eventuali imprecisioni generate dall'intelligenza artificiale o per danni indiretti derivanti dall'uso del servizio.`,
      ],
    },
    {
      heading: '6. Legge Applicabile e Foro Competente',
      paragraphs: [
        "I presenti Termini sono regolati dalla legge della Repubblica Italiana. Per qualsiasi controversia derivante o connessa all'interpretazione o esecuzione del presente accordo sarà competente in via esclusiva il Foro del luogo di residenza o domicilio del consumatore in Italia, ove applicabile.",
      ],
    },
  ],
};

export const cookie: LegalDoc = {
  title: 'Informativa sui Cookie (Cookie Policy)',
  description:
    'Informativa sui cookie di ProntoCurriculum: cookie tecnici e di terze parti utilizzati e come gestire le preferenze.',
  updated: UPDATED,
  sections: [
    {
      heading: '1. Cosa sono i Cookie',
      paragraphs: [
        "I cookie sono piccoli file di testo che i siti web visitati dagli utenti inviano ai loro terminali (computer, tablet, smartphone), dove vengono memorizzati per essere poi ritrasmessi agli stessi siti alla visita successiva. I cookie permettono di migliorare l'esperienza di navigazione e la sicurezza del sito.",
      ],
    },
    {
      heading: '2. Cookie Tecnici e Strettamente Necessari',
      paragraphs: [
        "ProntoCurriculum utilizza cookie tecnici strettamente necessari al corretto funzionamento dell'applicazione. In particolare:",
      ],
      list: [
        {
          lead: 'Cookie di autenticazione (Supabase, sb-*):',
          text: "necessari per mantenere l'autenticazione sicura dell'utente al proprio account e proteggere le richieste verso le API.",
        },
        {
          lead: 'Codice invito (pc_ref):',
          text: "memorizza per un massimo di 30 giorni l'eventuale codice di invito presente nel link con cui l'utente è arrivato sul sito, per poterlo associare all'account al momento della registrazione.",
        },
      ],
      after: [
        "Ai sensi della normativa vigente, per l'installazione dei cookie strettamente necessari non è richiesto il consenso preventivo degli utenti.",
      ],
    },
    {
      heading: '3. Cookie e Servizi di Terze Parti',
      paragraphs: [
        "Durante l'utilizzo del servizio o le procedure di pagamento, possono essere caricati script o cookie di fornitori terzi essenziali per la fornitura del servizio, tra cui:",
      ],
      list: [
        {
          lead: 'Stripe Inc.:',
          text: "cookie di sicurezza e antifrode necessari per l'elaborazione sicura dei pagamenti online.",
        },
        {
          lead: 'Fontshare / Google Fonts:',
          text: "caricamento di font tipografici ottimizzati (senza tracciamento pubblicitario dell'utente).",
        },
      ],
    },
    {
      heading: '4. Gestione e Revoca del Consenso',
      paragraphs: [
        `L'utente può in ogni momento modificare o revocare il proprio consenso ai cookie non necessari cancellando i dati di navigazione (cookie e archiviazione locale) dal proprio browser oppure contattando l'assistenza all'indirizzo: ${CONTACT}.`,
      ],
    },
  ],
};

/* English versions. They mirror the Italian documents above section by
 * section (same controller, processors, rights, retention and prices); any
 * change to one language must be made to the other. */

const UPDATED_EN = '7 December 2026';

export const privacyEn: LegalDoc = {
  title: 'Privacy Policy under EU Regulation 2016/679 (GDPR)',
  description:
    'ProntoCurriculum privacy policy under EU Regulation 2016/679 (GDPR): the data we collect, why we process it and your rights.',
  updated: UPDATED_EN,
  sections: [
    {
      heading: '1. Data controller',
      paragraphs: [
        `The controller of the personal data collected through the ProntoCurriculum.it website is ProntoCurriculum (the "Controller"). For any information or request, or to exercise the rights provided for by the GDPR, you can contact the Controller by email at: ${CONTACT}.`,
      ],
    },
    {
      heading: '2. Data collected and purposes',
      paragraphs: ['ProntoCurriculum collects and processes the following categories of personal data:'],
      list: [
        {
          lead: 'Personal and contact details:',
          text: 'first name, surname, email address, phone number and town or city of residence, entered while creating or filling in the CV.',
        },
        {
          lead: 'Professional and education details:',
          text: 'work experience, qualifications, technical and language skills, entered in the CV templates or uploaded as PDF or Word documents.',
        },
        {
          lead: 'Browsing and technical data:',
          text: 'IP address, browser type, device information and authentication logs.',
        },
        {
          lead: 'Payment data:',
          text: 'processed securely and exclusively by the third-party payment provider (Stripe Inc.). The Controller does not store credit card numbers.',
        },
      ],
      after: [
        "The data is processed solely for the following purposes: generating, optimising, translating and saving users' CVs; managing the account; sending service emails (for example email address confirmation, sign-in and purchase receipts); compliance with legal requirements and security obligations.",
      ],
    },
    {
      heading: '3. Legal basis for processing',
      paragraphs: ['Processing is based on the following legal grounds:'],
      list: [
        {
          lead: 'Performance of a contract and pre-contractual measures (Art. 6(1)(b) GDPR):',
          text: 'providing the CV creation and optimisation services requested by the user.',
        },
        {
          lead: 'Consent (Art. 6(1)(a) GDPR):',
          text: 'for the use of optional analytics cookies and for any service communications not strictly connected with the contract.',
        },
        {
          lead: 'Legitimate interest (Art. 6(1)(f) GDPR):',
          text: 'to ensure IT security, prevent fraud or abuse and maintain the service infrastructure.',
        },
      ],
    },
    {
      heading: '4. Use of artificial intelligence (AI)',
      paragraphs: [
        'To provide the features for analysing, writing, tailoring and translating CVs (such as ATS optimisation and the wording of job duties), ProntoCurriculum uses the APIs of third-party providers of artificial intelligence models (Groq, Google). The text of the CV is sent to these providers only when the user expressly requests one of these features; simply filling in, saving and downloading the CV does not involve sending any data.',
        "The data sent to AI models is strictly limited to the text needed for the requested processing. Our AI providers are bound by data processing agreements (DPAs) that comply with European security standards and prevent individual users' personal data from being used to train public models without further explicit consent.",
      ],
    },
    {
      heading: '5. Data retention and sharing',
      paragraphs: [
        "Personal data is stored on secure servers with a high level of technical security. The database and the authentication system are managed through Supabase on servers located in the European Union. Saved CVs remain linked to the user's account until the user explicitly asks for them to be deleted. Without a registered account, temporarily generated data is removed at the end of the browsing session, unless the law requires otherwise.",
        'To provide the service, data may be shared only with the following providers, to the extent needed for their respective functions:',
      ],
      list: [
        { lead: 'Supabase:', text: 'database and user authentication (EU servers).' },
        { lead: 'Stripe Inc.:', text: 'payment processing.' },
        { lead: 'Resend:', text: 'sending service emails.' },
        {
          lead: 'Groq, Google:',
          text: 'processing of the CV text, only when the user requests an AI feature.',
        },
      ],
    },
    {
      heading: '6. Your rights',
      paragraphs: ['Under Articles 15 to 22 of the GDPR, the data subject has the right at any time to:'],
      list: [
        'Obtain confirmation that their data exists and access its content (right of access).',
        'Ask for inaccurate data to be updated or corrected (right to rectification).',
        'Ask for their data and account to be deleted entirely (right to erasure, or "right to be forgotten").',
        'Restrict processing, or object to processing on legitimate grounds.',
        'Receive their data in a structured, readable format (right to data portability).',
      ],
      after: [`To exercise these rights or for any privacy request, simply send an email to: ${CONTACT}.`],
    },
  ],
};

export const termsEn: LegalDoc = {
  title: 'Terms and Conditions of Service',
  description:
    'ProntoCurriculum terms and conditions of service: rules for using the platform, purchases and liability.',
  updated: UPDATED_EN,
  sections: [
    {
      heading: '1. The service',
      paragraphs: [
        'These Terms and Conditions govern the use of the ProntoCurriculum.it web platform, a digital tool designed to help users create, optimise and translate CVs and cover letters and manage their job applications, using professional design templates and artificial intelligence (AI) technologies.',
      ],
    },
    {
      heading: '2. Use of the service and accounts',
      paragraphs: [
        'The basic features (such as creating a first CV) can be used free of charge. To save your work, edit it over time and use the advanced features, you need to create an account (by email or through federated sign-in such as Google), managed through Supabase. The user is responsible for the accuracy of the data they enter and for keeping their login details confidential.',
      ],
    },
    {
      heading: '3. Prices and payments',
      paragraphs: [
        'The first CV download is free. Further downloads are available as one-off purchases, with no subscription and no automatic renewal:',
      ],
      list: ['1 CV: €1.99', '3 CVs: €4.99'],
      after: [
        'All payments are handled and protected by the third-party platform Stripe Inc. You are charged once only, at the time of purchase.',
      ],
    },
    {
      heading: '4. Intellectual property',
      paragraphs: [
        'The software, user interface, design, logo, source code and design templates of ProntoCurriculum are the exclusive property of the Owner or its licensors. The user retains full intellectual ownership of all personal content, text and work experience entered in their CV.',
      ],
    },
    {
      heading: '5. Limitation of liability',
      paragraphs: [
        'ProntoCurriculum provides writing suggestions and ATS compatibility assessments based on algorithms and AI processing. The service is provided "as is". The Owner gives no guarantee whatsoever of employment, of obtaining job interviews or of infallibly passing specific automated screening filters, and cannot be held liable for any inaccuracies generated by artificial intelligence or for indirect damage arising from use of the service.',
      ],
    },
    {
      heading: '6. Governing law and jurisdiction',
      paragraphs: [
        'These Terms are governed by the law of the Italian Republic. Any dispute arising from or connected with the interpretation or performance of this agreement shall fall under the exclusive jurisdiction of the courts of the place where the consumer resides or is domiciled in Italy, where applicable.',
      ],
    },
  ],
};

export const cookieEn: LegalDoc = {
  title: 'Cookie Policy',
  description:
    'ProntoCurriculum cookie policy: the technical and third-party cookies we use and how to manage your preferences.',
  updated: UPDATED_EN,
  sections: [
    {
      heading: '1. What cookies are',
      paragraphs: [
        "Cookies are small text files that the websites users visit send to their devices (computers, tablets, smartphones), where they are stored and then sent back to the same websites on the next visit. Cookies help improve the browsing experience and the site's security.",
      ],
    },
    {
      heading: '2. Technical and strictly necessary cookies',
      paragraphs: [
        'ProntoCurriculum uses technical cookies that are strictly necessary for the application to work properly. In particular:',
      ],
      list: [
        {
          lead: 'Authentication cookies (Supabase, sb-*):',
          text: 'needed to keep the user securely signed in to their account and to protect requests to the APIs.',
        },
        {
          lead: 'Invitation code (pc_ref):',
          text: 'stores, for up to 30 days, any invitation code contained in the link through which the user arrived on the site, so that it can be linked to the account at sign-up.',
        },
      ],
      after: [
        "Under current legislation, users' prior consent is not required for strictly necessary cookies.",
      ],
    },
    {
      heading: '3. Third-party cookies and services',
      paragraphs: [
        'While the service is in use or during payment, scripts or cookies from third-party providers that are essential to providing the service may be loaded, including:',
      ],
      list: [
        {
          lead: 'Stripe Inc.:',
          text: 'security and anti-fraud cookies needed to process online payments securely.',
        },
        {
          lead: 'Fontshare / Google Fonts:',
          text: 'loading of optimised typefaces (with no advertising tracking of the user).',
        },
      ],
    },
    {
      heading: '4. Managing and withdrawing consent',
      paragraphs: [
        `You can change or withdraw your consent to non-essential cookies at any time by clearing your browsing data (cookies and local storage) in your browser, or by contacting support at: ${CONTACT}.`,
      ],
    },
  ],
};

/** Every legal document by site language. */
export const LEGAL = {
  it: { privacy, terms, cookies: cookie },
  en: { privacy: privacyEn, terms: termsEn, cookies: cookieEn },
} as const satisfies Record<'it' | 'en', Record<'privacy' | 'terms' | 'cookies', LegalDoc>>;
