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
