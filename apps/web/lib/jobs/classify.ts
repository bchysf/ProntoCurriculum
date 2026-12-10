import 'server-only';

import type { EmploymentType, Job, JobCategory, RawJob, Salary, Seniority, WorkMode } from './types';
import { JOB_CATEGORIES } from './types';
import { escapeRegExp, fold } from './text';
import { extractSkills } from './skills';

export { extractSkills, SKILLS, type SkillEntry } from './skills';

/* The categorisation engine: RawJob -> Job. Everything here is heuristics on
   title, description and provider tags, in English, Italian, French, German
   and Spanish. */

// ---------------------------------------------------------------------------
// Category taxonomy
// ---------------------------------------------------------------------------
// Each category lists strong keywords (weight 2) and weak ones (weight 1).
// "word*" matches as a prefix (infermier* -> infermiere, infermiera).
// "!WORD" is case-sensitive (acronyms such as IT, RN, HR that are also words).
// Multi-word phrases get a bonus so the specific beats the generic:
// "data engineer" outranks the bare "engineer".

type Taxon = { strong: string[]; weak: string[] };

const TAXONOMY: Record<Exclude<JobCategory, 'other'>, Taxon> = {
  software: {
    strong: [
      'software', 'software engineer*', 'software developer*', 'software development', 'developer*', 'programmer*', 'full stack', 'full-stack', 'fullstack',
      'frontend', 'front-end', 'front end', 'backend', 'back-end', 'back end', 'devops', 'site reliability', '!SRE', 'web developer*',
      'mobile engineer*', 'mobile developer*', 'ios engineer*', 'ios developer*', 'android engineer*', 'android developer*',
      'platform engineer*', 'infrastructure engineer*', 'cloud engineer*', 'cloud architect*', 'security engineer*', 'application security',
      'cybersecurity', 'cyber security', 'security analyst*', 'penetration tester', 'qa engineer*', 'qa analyst*', 'sdet', 'test automation',
      'software architect*', 'solutions architect*', 'it support', 'help desk', 'helpdesk', 'service desk', 'desktop support',
      'system administrator*', 'systems administrator*', 'sysadmin', 'network engineer*', 'network administrator*', 'it technician*',
      'it specialist*', 'it analyst*', 'it manager*', 'game developer*', 'embedded software', 'firmware engineer*', 'engineering manager*',
      'tech lead', 'technical lead', 'server engineer*', 'server administrator*', 'server-side', 'coder', 'salesforce developer*',
      'sviluppatore*', 'sviluppatrice*', 'programmatore*', 'programmatrice*', 'ingegnere del software', 'ingegnere software', 'tecnico informatico',
      'sistemista', 'developpeur*', 'ingenieur logiciel', 'ingenieure logiciel', 'technicien informatique', 'administrateur systeme*',
      'entwickler*', 'softwareentwickler*', 'informatiker*', 'fachinformatiker*', 'systemadministrator*', 'desarrollador*', 'programador*',
      'ingeniero de software', 'tecnico de sistemas', 'informatico', 'informatica',
    ],
    weak: [
      'javascript', 'typescript', 'python', 'java', 'react', 'kubernetes', 'microservices', 'api*', 'cloud', 'saas',
      'coding', 'codebase', 'distributed systems', '!IT', 'information technology', 'computer science', 'devsecops', 'web',
    ],
  },
  data: {
    strong: [
      'data scien*', 'data engineer*', 'data analyst*', 'data analytics', 'analytics engineer*', 'machine learning', 'ml engineer*',
      '!ML', 'ai engineer*', 'ai researcher*', 'applied scientist*', 'business intelligence', 'bi analyst*', 'bi developer*', 'bi engineer*',
      'data architect*', 'database administrator*', 'dba', 'statistician*', 'quantitative analyst*', 'quantitative researcher*', 'quant',
      'analytics', 'deep learning', 'nlp', 'computer vision', 'mlops', 'big data', 'data platform', 'data warehouse', 'reporting analyst*',
      'insights analyst*', 'data governance', 'data management', 'data quality', 'analista dati', 'analista di dati', 'scienziato dei dati',
      'ingegnere dei dati', 'analyste de donnees', 'ingenieur de donnees', 'scientifique des donnees', 'datenanalyst*', 'datenwissenschaftler*',
      'dateningenieur*', 'analista de datos', 'cientifico de datos', 'ingeniero de datos', 'llm', 'large language model*', 'generative ai',
    ],
    weak: [
      'data', 'sql', 'tableau', 'power bi', 'statistic*', 'pandas', 'pytorch', 'tensorflow', 'spark', 'snowflake', 'dbt', 'modeling',
      'modelling', 'artificial intelligence', '!AI', 'dashboards', 'etl', 'dati', 'donnees', 'daten', 'datos',
    ],
  },
  design: {
    strong: [
      'designer*', 'product design*', 'graphic design*', 'visual design*', 'interaction design*', 'ux design*', 'ui design*', '!UX', '!UI',
      'user experience', 'user interface', 'ux research*', 'user research*', 'art director*', 'creative director*', 'illustrator*',
      'motion design*', 'brand design*', 'web design*', 'industrial design*', 'interior design*', 'animator*', 'fashion design*',
      'graphiste*', 'grafico', 'grafica', 'grafiker*', 'gestalter*', 'disenador*', 'diseno grafico', 'web designer', 'ux writer*',
      'content designer*', 'design system*', '3d artist*', 'concept artist*',
    ],
    weak: ['figma', 'sketch', 'adobe', 'photoshop', 'illustrator', 'typography', 'prototyp*', 'wireframe*', 'creative', 'design', 'portfolio'],
  },
  product: {
    strong: [
      'product manager*', 'product owner*', 'product lead*', 'head of product', 'product management', 'group product manager*',
      'vp of product', 'vp product', 'chief product officer', 'product operations', 'technical product manager*', 'technical program manager*',
      'product director*', 'director of product', 'responsabile prodotto', 'chef de produit', 'proprietaire produit', 'produktmanager*',
      'produktverantwortlich*', 'produktowner*', 'gerente de producto', 'jefe de producto', 'product specialist*',
    ],
    weak: ['roadmap*', 'user stories', 'product discovery', 'prd', 'product strategy', 'product requirements', 'backlog'],
  },
  marketing: {
    strong: [
      'marketing', 'marketer*', 'seo', 'sem', 'ppc', 'growth marketing', 'content marketing', 'social media', 'community manager*',
      'brand manager*', 'brand marketing', 'product marketing', 'public relations', '!PR', 'copywriter*', 'demand generation', 'demand gen',
      'lifecycle marketing', 'crm manager*', 'email marketing', 'performance marketing', 'paid media', 'paid social', 'digital marketing',
      'campaign manager*', 'influencer*', 'growth manager*', 'communications manager*', 'communications specialist*', 'marketing manager*',
      'mercatique', 'responsabile marketing', 'charge de communication',
      'event marketing', 'partner marketing', 'field marketing', 
    ],
    weak: ['affiliate*', 'comunicacion', 'kommunikation', 'comunicazione', 'communication', 'campaign*', 'brand', 'google ads', 'hubspot', 'audience*', 'go-to-market', 'gtm', 'engagement', 'acquisition', 'awareness'],
  },
  sales: {
    strong: [
      'sales', 'account executive*', 'account manager*', 'business development', 'bdr', 'sdr', 'sales development', 'inside sales',
      'sales representative*', 'sales rep', 'territory manager*', 'key account*', 'partnerships manager*', 'partnership manager*',
      'solutions engineer*', 'sales engineer*', 'presales', 'pre-sales', 'channel manager*', 'enterprise account*', 'commercial manager*',
      'commerciale', 'venditore', 'venditrice', 'vendite', 'agente di commercio', 'area manager', 'vertrieb*', 'aussendienst*',
      'account manager', 'ingenieur commercial', 'charge d affaires', 'technico-commercial*', 'ventas', 'comercial',
      'ejecutivo de cuentas', 'ejecutivo comercial', 'agente comercial', 'business developer*', 
    ],
    weak: ['revenue', 'commercial', 'quota*', 'pipeline', 'crm', 'salesforce', 'prospect*', 'b2b', 'deal*', 'closing', 'leads', 'cold call*', 'commission*', 'upsell*'],
  },
  customer: {
    strong: [
      'customer success', 'customer support', 'customer service*', 'customer care', 'customer experience', 'client success',
      'client service*', 'support specialist*', 'support agent*', 'support representative*', 'support associate*', 'support engineer*',
      'technical support', 'call center', 'call centre', 'contact center', 'contact centre', 'customer operations', 'customer onboarding',
      'implementation specialist*', 'implementation manager*', 'onboarding specialist*', 'customer advocate*', 'patient care advocate*',
      'service client', 'relation client', 'conseiller client*', 'charge de clientele', 'servizio clienti', 'assistenza clienti',
      'customer care', 'operatore call center', 'kundenservice', 'kundenbetreu*', 'kundendienst', 'kundenberater*', 'atencion al cliente',
      'servicio al cliente', 'teleoperador*', 'customer representative*', 'member services', 'guest services',
    ],
    weak: ['zendesk', 'intercom', 'tickets', 'ticketing', 'customer satisfaction', 'csat', 'nps', 'churn', 'retention', 'customer'],
  },
  finance: {
    strong: [
      'accountant*', 'accounting', 'finance', 'financial analyst*', 'controller*', 'comptroller*', 'bookkeeper*', 'auditor*',
      'audit', 'tax', 'treasury', 'payroll', 'accounts payable', 'accounts receivable', 'fp&a', 'cfo', 'investment banking', 
      'actuar*', 'underwriter*', 'credit analyst*', 'risk analyst*', 'financial advisor*', 'financial planner*', 'wealth manag*', 'banker*',
      'teller*', 'loan officer*', 'mortgage*', 'insurance', 'billing specialist*', 'collections', 'claims adjuster*', 'claims',
      'contabile', 'contabilita', 'ragioniere', 'commercialista', 'revisore', 'tesoreria', 'amministrazione e finanza', 'comptable*',
      'comptabilite', 'controleur de gestion', 'expert-comptable', 'buchhalter*', 'buchhaltung', 'steuerberater*', 'finanz*', 'controlling',
      'contable', 'contador*', 'finanzas', 'tesorer*', 'auditor', 'equity research', 'private equity', 'portfolio manager*', 'trader*',
    ],
    weak: ['investment', 'financial', 'excel', 'gaap', 'ifrs', 'budget*', 'reconciliation*', 'ledger', 'invoic*', 'cpa', 'forecast*', 'p&l', 'bank*', 'fintech'],
  },
  hr: {
    strong: [
      'recruiter*', 'recruiting', 'recruitment', 'talent acquisition', 'human resources', '!HR', 'people operations', 'people partner*',
      'hrbp', 'hr business partner*', 'compensation analyst*', 'compensation manager*', 'benefits specialist*', 'benefits analyst*',
      'benefits administrator*', 'total rewards', 'learning and development', 'talent management', 'sourcer*', 'hr generalist*',
      'employee relations', 'workforce planning', 'people team', 'people & culture', 'people and culture', 'risorse umane',
      'selezionatore', 'selezionatrice', 'addetto selezione', 'ricerca e selezione', 'ressources humaines', 'charge de recrutement',
      'recruteur*', '!RH', 'personalreferent*', 'personalwesen', 'personalsachbearbeiter*', 'personalberater*', 'personalabteilung',
      'recursos humanos', 'reclutador*', 'tecnico de seleccion', 'payroll specialist*', 'hris',
    ],
    weak: ['hiring', 'candidates', 'interview*', 'onboarding', 'talent', 'employee engagement', 'headcount'],
  },
  legal: {
    strong: [
      'lawyer*', 'attorney*', 'counsel', 'legal', 'paralegal*', 'solicitor*', 'barrister*', 'compliance officer*', 'compliance manager*',
      'compliance analyst*', 'compliance', 'notary', 'avvocato', 'avvocata', 'giurista', 'ufficio legale', 'avocat*', 'juriste*',
      'rechtsanwalt*', 'rechtsanwaltin', 'jurist*', 'syndikus*', 'abogado*', 'juridico', 'asesor juridico', 'contract manager*',
      'privacy counsel', 'regulatory counsel', 'legal assistant*', 'law clerk*', 'general counsel', 'law firm', 'litigation',
    ],
    weak: ['privacy', 'contracts', 'regulatory', 'gdpr', 'law', 'statut*', 'licensing', 'intellectual property'],
  },
  operations: {
    strong: [
      'operations manager*', 'business operations', 'project manager*', 'program manager*', 'project coordinator*',
      'program coordinator*', 'chief of staff', 'business analyst*', 'process improvement', 'procurement', 'buyer*',
      'purchasing', 'facilities', 'facility manager*', 'general manager*', 'operations analyst*', 'revenue operations', 'sales operations',
      'bizops', 'project management', 'pmo', 'trust and safety', 'trust & safety', 'risk operations', 'fraud', 'strategy & operations',
      'responsabile operativo', 'project manager', 'capo progetto', 'acquisti', 'buyer', 'chef de projet', 'responsable des operations',
      'acheteur*', 'projektleiter*', 'projektmanager*', 'einkauf*', 'betriebsleiter*', 'jefe de proyecto*', 'gestor de proyectos',
      'compras', 'responsable de operaciones', 'consulting', 'management consultant*',
    ],
    weak: ['consultant*', 'strategy', 'operations', 'kpi*', 'stakeholder*', 'process*', 'vendor*', 'efficiency', 'operational', 'cross-functional', 'scaling', 'okrs'],
  },
  logistics: {
    strong: [
      'warehouse', 'logistics', 'supply chain', 'forklift', 'driver*', 'delivery driver*', 'truck driver*', 'cdl', 'courier*',
      'dispatcher*', 'shipping', 'receiving', 'picker*', 'packer*', 'material handler*', 'materials handler*', 'inventory', 'fulfillment',
      'fulfilment', 'distribution center', 'distribution centre', 'freight', 'transportation', 'fleet', 'shipper*', 'loader*', 'dock',
      'magazzin*', 'mulettista', 'carrellista', 'autista', 'corriere', 'logistica', 'spedizion*', 'magasinier*', 'cariste*', 'chauffeur*',
      'livreur*', 'logistique', 'preparateur de commandes', 'lagerist*', 'lager*', 'fahrer*', 'kommissionier*', 'logistik*', 'staplerfahrer*',
      'almacen*', 'repartidor*', 'conductor*', 'carretillero*', 'mozo de almacen', 'preparador de pedidos', 'customs',
      'delivery associate*', 'demand planner*', 'supply planner*', 'trucking',
    ],
    weak: ['export*', 'import*', 'route', 'delivery', 'pallet*', 'loading', 'unloading', 'routes', 'shipments', 'carrier*', '3pl', 'wms', 'stock'],
  },
  engineering: {
    strong: [
      'mechanical engineer*', 'electrical engineer*', 'civil engineer*', 'structural engineer*', 'chemical engineer*', 'industrial engineer*',
      'manufacturing engineer*', 'process engineer*', 'quality engineer*', 'mechatronic*', 'aerospace engineer*', 'hardware engineer*',
      'design engineer*', 'project engineer*', 'field engineer*', 'controls engineer*', 'automation engineer*', 'reliability engineer*',
      'piping', 'hvac engineer*', 'environmental engineer*', 'geotechnical', 'surveyor*', 'drafter*', 'draftsman', 'drafting', 'estimator*',
      'avionics', 'propulsion', 'rf engineer*', 'pcb', 'electronics engineer*', 'mechanical', 'electrical engineering',
      'civil engineering', 'mechanical engineering', 'manufacturing', 'test engineer*', 'validation engineer*', 'production engineer*',
      'systems engineer*', 'architect', 'architecte', 'architetto', 'architekt*', 'arquitecto', 'ingegnere meccanico',
      'ingegnere elettrico', 'ingegnere civile', 'ingegnere gestionale', 'ingegnere*', 'progettista*', 'disegnatore tecnico',
      'ingenieur mecanique', 'ingenieur*', 'bureau d etudes', 'maschinenbau*', 'konstrukteur*', 'elektroingenieur*', 'bauingenieur*',
      'ingeniero*', 'ingenieria', 'proyectista', 'cad designer*', 'structural', 'thermal', 'materials engineer*', 'robotics',
    ],
    weak: ['autocad', 'solidworks', 'catia', 'revit', 'cad', 'engineering', 'prototype*', 'fabrication', 'tolerances', 'schematics', 'hardware'],
  },
  healthcare: {
    strong: [
      'nurse*', 'nursing', 'registered nurse*', '!RN', '!LPN', '!LVN', '!RPN', '!CNA', '!NP', 'nurse practitioner*', 'physician*', 'doctor*',
      'surgeon*', 'physical therapist*', 'physiotherapist*', 'occupational therapist*', 'respiratory therapist*', 'speech-language pathologist*',
      'speech language pathologist*', 'therapist*', 'pharmacist*', 'pharmacy', 'medical assistant*', 'dental', 'dentist*', 'hygienist*',
      'caregiver*', 'care aide*', 'care assistant*', 'personal support worker*', '!PSW', 'health care aide*', 'healthcare aide*', '!HCA',
      'home health', 'hospice', 'clinician*', 'paramedic*', '!EMT', 'radiolog*', 'sonograph*', 'phlebotom*', 'medical', 'healthcare',
      'health care', 'psychologist*', 'psychiatrist*', 'psychiatric', 'counselor*', 'counsellor*', 'social worker*', 'case manager*',
      'veterinar*', 'vet tech*', 'optometrist*', 'optician*', 'audiologist*', 'dietitian*', 'nutritionist*', 'midwi*', 'hospitalist*',
      'anesthesi*', 'patient care', 'clinic', 'clinical', 'caregiving', 'support worker*', 'behavioral health', 'mental health',
      'infermier*', 'medico', 'operatore socio sanitario', '!OSS', 'fisioterapist*', 'farmacist*', 'odontoiatr*', 'logopedist*',
      'infirmier*', 'aide-soignant*', 'aide soignant*', 'medecin*', 'pharmacien*', 'kinesitherapeute*', 'sage-femme', 'pflegefachkraft*',
      'pflegefachmann', 'pflegefachfrau', 'pflegekraft*', 'pflege*', 'krankenschwester*', 'krankenpfleger*', 'altenpfleger*', 'arzt',
      'arztin', 'facharzt*', 'gesundheits*', 'enfermer*', 'auxiliar de enfermeria', 'fisioterapeuta*', 'farmaceutic*', 'tecnico en cuidados',
    ],
    weak: ['patient*', 'hospital*', 'bls', 'acls', 'ehr', 'emr', 'care', 'health', 'medicine', 'treatment', 'diagnos*', 'icu', 'hipaa'],
  },
  education: {
    strong: [
      'teacher*', 'teaching', 'tutor*', 'instructor*', 'professor*', 'lecturer*', 'educator*', 'teaching assistant*', 'school',
      'curriculum', 'instructional design*', 'early childhood', 'daycare', 'childcare', 'child care', 'nanny', 'librarian*', 'academic',
      'faculty', 'education', 'educational', 'paraprofessional*', 'paraeducator*', 'substitute teacher*', 'esl', 'tefl',
      'insegnante*', 'docente*', 'educatore', 'educatrice', 'professore', 'professoressa', 'maestra', 'maestro', 'formatore', 'formatrice',
      'enseignant*', 'professeur*', 'formateur*', 'formatrice', 'educateur*', 'educatrice*', 'lehrer*', 'lehrkraft*', 'erzieher*',
      'dozent*', 'padagog*', 'profesor*', 'educador*', 'docencia', 'e-learning', 'learning designer*', 'trainer*', 'admissions',
    ],
    weak: ['students', 'student', 'classroom*', 'learning', 'school*', 'university', 'college', 'pupils', 'lesson*', 'scuola', 'ecole', 'schule', 'escuela'],
  },
  hospitality: {
    strong: [
      'chef*', 'cook*', 'line cook*', 'sous chef*', 'kitchen', 'restaurant*', 'waiter*', 'waitress*', 'bartender*', 'barista*', 'host',
      'hostess*', 'dishwasher*', 'housekeeper*', 'housekeeping', 'hotel*', 'front desk agent*', 'front desk', 'concierge*', 'food service',
      'catering', 'banquet*', 'hospitality', 'travel agent*', 'tour guide*', 'food and beverage', 'f&b', 'crew member*', 'busser*',
      'server', 'servers', 'room attendant*', 'guest service*', 'event staff', 'cameriere', 'cameriera', 'cuoco', 'cuoca', 'aiuto cuoco',
      'lavapiatti', 'pizzaiolo', 'albergo', 'ristorante', 'ristorazione', 'portiere', 'serveur*', 'serveuse*', 'cuisinier*', 'commis',
      'plongeur*', 'receptionniste*', 'hotellerie', 'restauration', 'koch', 'kochin', 'kellner*', 'servicekraft*', 'hotelfach*',
      'gastronomie', 'gastro*', 'camarero*', 'cocinero*', 'ayudante de cocina', 'recepcionista*', 'hosteleria', 'restauracion',
    ],
    weak: ['guests', 'guest', 'menu*', 'food', 'beverage*', 'cocktail*', 'dining', 'culinary', 'resort*', 'tips'],
  },
  retail: {
    strong: [
      'retail', 'store manager*', 'assistant store manager*', 'sales associate*', 'cashier*', 'shop assistant*', 'store associate*',
      'merchandiser*', 'visual merchandis*', 'stock associate*', 'stocker*', 'shelf', 'boutique', 'department manager*', 'store',
      'customer assistant*', 'retail associate*', 'sales floor', 'commesso', 'commessa', 'addetto vendite', 'addetta vendite', 'addetto alle vendite',
      'cassiere', 'cassiera', 'scaffalista', 'negozio', 'vendeur*', 'vendeuse*', 'caissier*', 'caissiere*', 'employe libre-service',
      'conseiller de vente', 'verkaufer*', 'kassierer*', 'einzelhandel*', 'filialleiter*', 'dependient*', 'cajero*', 'reponedor*',
      'tienda', 'grocery', 'supermarket*', 'pharmacy assistant*', 'key holder', 'keyholder', 'shift lead*',
    ],
    weak: ['shop', 'customers', 'merchandise', 'point of sale', 'pos', 'planogram*', 'shoppers', 'in-store'],
  },
  trades: {
    strong: [
      'electrician*', 'plumber*', 'carpenter*', 'welder*', 'mechanic*', 'maintenance technician*', 'hvac technician*', 'hvac',
      'service technician*', 'field technician*', 'automotive technician*', 'diesel*', 'millwright*', 'machinist*', 'cnc operator*',
      'cnc machinist*', 'pipefitter*', 'sheet metal', 'ironworker*', 'roofer*', 'painter*', 'drywall*', 'mason*', 'bricklayer*', 'glazier*',
      'locksmith*', 'apprentice*', 'journeyman', 'journeyperson', 'construction', 'laborer*', 'labourer*', 'general labour', 'general labor',
      'handyman', 'landscaper*', 'groundskeeper*', 'janitor*', 'custodian*', 'cleaner*', 'cleaning', 'heavy equipment', 'equipment operator*',
      'crane operator*', 'machine operator*', 'production worker*', 'production associate*', 'assembler*', 'installer*', 
      'maintenance', 'facilities technician*', 'elevator', 'red seal', 'electrical', 'plumbing', 'welding',
      'elettricista*', 'idraulico', 'saldatore', 'meccanico', 'manutentore', 'muratore', 'carpentiere', 'operaio', 'operaia', 'falegname',
      'tecnico manutentore', 'manutenzione', 'electricien*', 'plombier*', 'soudeur*', 'mecanicien*', 'menuisier*', 'macon*', 'ouvrier*',
      'technicien de maintenance', 'elektriker*', 'elektroniker*', 'installateur*', 'schweisser*', 'mechaniker*', 'mechatroniker*',
      'tischler*', 'schreiner*', 'maurer*', 'handwerk*', 'anlagenmechaniker*', 'electricista*', 'fontanero*', 'soldador*', 'mecanico*',
      'carpintero*', 'albanil*', 'operario*', 'tecnico de mantenimiento', 'peon*',
    ],
    weak: ['technician', 'osha', 'tools', 'blueprints', 'trade*', 'licensed', 'job site', 'jobsite', 'repair*', 'install*', 'troubleshoot*', 'forklift'],
  },
  admin: {
    strong: [
      'administrative assistant*', 'admin assistant*', 'executive assistant*', 'office manager*', 'office administrator*', 'receptionist*',
      'secretary', 'secretaries', 'clerk*', 'data entry', 'office assistant*', 'administrative coordinator*', 'administrative',
      'virtual assistant*', 'personal assistant*', 'front office', 'office coordinator*', 'administrative business partner*',
      'scheduler*', 'impiegat* amministrativ*', 'amministrativo', 'amministrativa', 'segretari*', 'segreteria', 'back office',
      'assistente amministrativ*', 'assistente di direzione', 'receptionist', 'assistant administratif', 'assistante administrative',
      'secretaire*', 'assistante de direction', 'assistant de direction', 'sachbearbeiter*', 'burokauf*', 'buro*', 'assistenz*',
      'sekretar*', 'kaufmannisch*', 'verwaltung*', 'administrativo', 'administrativa', 'auxiliar administrativo', 'secretaria*',
      'recepcionista', 
    ],
    weak: ['administration', 'records', 'coordinator', 'calendar*', 'scheduling', 'filing', 'microsoft office', 'office', 'travel arrangements', 'expense reports', 'typing'],
  },
  science: {
    strong: [
      'scientist*', 'research scientist*', 'researcher*', 'chemist*', 'biologist*', 'microbiologist*', 'physicist*', 'lab technician*',
      'laboratory', 'lab assistant*', 'research associate*', 'research assistant*', 'clinical research', 'biotech*', 'r&d', 'postdoc*',
      'postdoctoral', 'geologist*', 'environmental scientist*', 'ecologist*', 'bioinformatic*', 'pharmacolog*', 'toxicolog*',
      'field application scientist*', 'formulation*', 'quality control analyst*', 'qc analyst*', 'research', 'scientific',
      'chimico', 'chimica', 'biologo', 'biologa', 'ricercatore', 'ricercatrice', 'tecnico di laboratorio', 'chercheur*', 'chercheuse*',
      'chimiste*', 'biologiste*', 'technicien de laboratoire', 'wissenschaftl*', 'forscher*', 'chemiker*', 'biologe*', 'laborant*',
      'investigador*', 'quimico*', 'biologo*', 'tecnico de laboratorio',
    ],
    weak: ['experiment*', 'lab', 'assay*', 'molecular', 'genomic*', 'protein*', 'cell*', 'peer-reviewed', 'phd', 'publications'],
  },
  media: {
    strong: [
      'journalist*', 'reporter*', 'editor*', 'writer*', 'content writer*', 'copy editor*', 'producer*', 'video editor*', 'videographer*',
      'photographer*', 'camera operator*', 'broadcast*', 'presenter*', 'news', 'publishing', 'content creator*', 'podcast*', 'film*',
      'translator*', 'interpreter*', 'localization', 'localisation', 'technical writer*', 'editorial', 'audio engineer*', 'sound engineer*',
      'giornalist*', 'redattore', 'redattrice', 'traduttore', 'traduttrice', 'fotografo', 'fotografa', 'montatore video', 'videomaker',
      'journaliste*', 'redacteur*', 'redactrice*', 'traducteur*', 'traductrice*', 'photographe*', 'monteur*', 'redakteur*', 'ubersetzer*',
      'fotograf*', 'periodista*', 'redactor*', 'traductor*', 'fotografo*', 'media', 'entertainment', 'tv', 'radio',
    ],
    weak: ['content', 'stories', 'storytelling', 'audience', 'articles', 'video', 'publication*', 'newsroom', 'magazine'],
  },
};

const CATEGORY_ORDER = JOB_CATEGORIES.filter((c): c is Exclude<JobCategory, 'other'> => c !== 'other');

type Cat = Exclude<JobCategory, 'other'>;
type Entry = { cat: Cat; weight: number; stem: string; prefix: boolean };
type Index = { re: RegExp; exact: Map<string, Entry[]>; prefixes: Entry[] };

/* All keywords of all categories go into one alternation (one per case
   mode), longest first, so each position of the text is scanned once and
   the most specific phrase wins: "registered nurse" over "nurse". */
function buildIndex(caseSensitive: boolean): Index {
  const exact = new Map<string, Entry[]>();
  const prefixes: Entry[] = [];
  const stems = new Map<string, string>(); // stem -> regex source
  for (const cat of CATEGORY_ORDER) {
    const t = TAXONOMY[cat];
    for (const [list, weight] of [[t.strong, 2], [t.weak, 1]] as const) {
      for (const w of list) {
        if (w.startsWith('!') !== caseSensitive) continue;
        const k = caseSensitive ? w.slice(1) : fold(w);
        const prefix = k.endsWith('*');
        const stem = prefix ? k.slice(0, -1) : k;
        const e: Entry = { cat, weight, stem, prefix };
        if (prefix) prefixes.push(e);
        else exact.set(stem, [...(exact.get(stem) ?? []), e]);
        const src = escapeRegExp(stem) + (prefix ? String.raw`[\p{L}\p{N}-]*` : '');
        if (!stems.has(stem) || prefix) stems.set(stem, src);
      }
    }
  }
  const alts = [...stems.entries()].sort((a, b) => b[0].length - a[0].length).map(([, src]) => src);
  const re = new RegExp(String.raw`(?<![\p{L}\p{N}])(?:${alts.join('|')})(?![\p{L}\p{N}])`, 'gu');
  return { re, exact, prefixes };
}

let indexes: [Index, Index] | null = null;

/** Score of one text for every category: distinct keywords found, weighted,
    with a bonus for multi-word phrases. */
function scoreText(raw: string, folded: string): Map<Cat, number> {
  indexes ??= [buildIndex(false), buildIndex(true)];
  const scores = new Map<Cat, number>();
  const seen = new Set<string>();
  for (const [i, idx] of indexes.entries()) {
    const text = i === 0 ? folded : raw;
    for (const m of text.matchAll(idx.re)) {
      const s = m[0];
      const hits = [...(idx.exact.get(s) ?? []), ...idx.prefixes.filter((e) => s.startsWith(e.stem))];
      for (const e of hits) {
        const key = `${e.cat}|${e.stem}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const words = e.stem.split(/[\s-]+/).filter((w) => /\p{L}/u.test(w)).length;
        scores.set(e.cat, (scores.get(e.cat) ?? 0) + e.weight * (1 + 0.25 * (words - 1)));
      }
    }
  }
  return scores;
}

const DESCRIPTION_SCAN = 4000;
const DESCRIPTION_CAP = 4; // a long ad can tip a close call, not overrule the title

// Generic "engineer" with nothing else around it is most often software in
// this job market; a faint hint that any specific keyword overrides.
const ENGINEER_HINT = /(?<![\p{L}])(engineer|engineering|ingegnere|ingenieur|ingeniero)(?![\p{L}])/iu;

export function categorise(title: string, description: string, tags: string[]): JobCategory {
  const titleScores = scoreText(title, fold(title));
  const desc = description.slice(0, DESCRIPTION_SCAN);
  const descScores = scoreText(desc, fold(desc));
  const tagText = tags.join(' | ');
  const tagScores = scoreText(tagText, fold(tagText));

  let best: JobCategory = 'other';
  let bestScore = 0;
  let bestTitle = 0;
  for (const cat of CATEGORY_ORDER) {
    const ts = titleScores.get(cat) ?? 0;
    let score = ts * 3 + Math.min(descScores.get(cat) ?? 0, DESCRIPTION_CAP) + (tagScores.get(cat) ?? 0) * 2;
    if (cat === 'software' && ENGINEER_HINT.test(title)) score += 1.5;
    if (score > bestScore || (score === bestScore && score > 0 && ts > bestTitle)) {
      best = cat;
      bestScore = score;
      bestTitle = ts;
    }
  }
  return best;
}

// ---------------------------------------------------------------------------
// Seniority
// ---------------------------------------------------------------------------

/** Case-insensitive whole-word regex that also treats accented letters as letters. */
function words(alternation: string): RegExp {
  return new RegExp(String.raw`(?<![\p{L}\p{N}])(?:${alternation})(?![\p{L}\p{N}])`, 'iu');
}

const L = String.raw`\p{L}*`; // rest of a word
const RX_INTERN = words(
  `intern|interns|internship|co-?op|stagiaire|stage(?! (manager|technician|hand))|tirocin${L}|praktikant${L}|praktikum|werkstudent${L}|becari[oa]|pr[aá]cticas|summer student|alternan(t|te|ce)`,
);
const RX_EXEC = words(
  `director|directrice|directeur|direttore|direttrice|direktor${L}|directora?|vp|svp|evp|vice[- ]president|chief|ceo|cto|cfo|coo|cmo|cio|ciso|cpo|president|gesch[aä]ftsf[uü]hrer${L}|managing partner`,
);
const RX_NOT_EXEC = words('assistant|assistante|assistente|coordinator|associate|analyst|intern|office of');
const RX_LEAD = words(
  // "Staff Nurse" / "Staff Accountant" are ordinary roles; "Staff Engineer" is a senior IC level.
  String.raw`staff [\p{L} ]{0,30}?(engineer|scientist|designer|developer|architect|researcher|product manager)|principal|lead|leader|head|manager|supervisor|superintendent|foreman|forewoman|team ?lead|responsabile|capo|coordinatore|leiter${L}|teamleiter${L}|chef de|responsable|jefe|jefa|gerente|encargad[oa]`,
);
// "Manager" in these titles names an individual-contributor role, not a people lead.
const RX_IC_MANAGER = words(
  '(account|product|project|program|programme|customer success|client success|case|community|social media|content|campaign|category|partner|partnerships|relationship|territory|property|success|marketing|brand|channel|key account|crm|growth|portfolio|wealth|insurance|claims|sales|office|payroll|benefits|events?|implementation|engagement|lifecycle) manager',
);
const RX_REAL_LEAD = words('staff|principal|lead|head|supervisor|senior manager|group manager|director');
const RX_SENIOR = words(String.raw`senior|snr|sr\.?|iii|iv|level [345]|expert|esperto|confirm[ée]e?|erfahren${L}|s[eé]nior`);
const RX_JUNIOR = words(
  String.raw`junior|jr\.?|entry[- ]level|graduate|new grad|trainee|apprentice|apprenti|apprendista|azubi|auszubildende${L}|berufseinsteiger${L}|neolaureat${L}|neodiplomat${L}|d[ée]butant${L}|principiante|associate (product|software|engineer|analyst|consultant|developer|designer|data|account executive)`,
);

function yearsRequired(description: string): number | null {
  const d = description.slice(0, 6000);
  const re = /(\d{1,2})\s*(?:\+|plus)?\s*(?:(?:-|–|to|a|bis|à)\s*\d{1,2}\s*)?\+?\s*(?:years?|yrs?|anni|ans|jahre?n?|a[nñ]os)\b(?:[^.\n]{0,60}?)\b(experience|exp|esperienza|exp[eé]rience|erfahrung|experiencia|working|work|industry|professional|in\b)/gi;
  let min: number | null = null;
  for (const m of d.matchAll(re)) {
    const n = Number(m[1]);
    if (n > 0 && n <= 25) min = min === null ? n : Math.min(min, n);
  }
  return min;
}

export function seniorityOf(title: string, description: string): Seniority {
  const t = title.replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/\s+/g, ' ').trim();
  if (RX_INTERN.test(t)) return 'intern';
  if (RX_EXEC.test(t) && !RX_NOT_EXEC.test(t)) return 'executive';
  if (RX_LEAD.test(t) && (!RX_IC_MANAGER.test(t) || RX_REAL_LEAD.test(t))) return 'lead';
  if (RX_SENIOR.test(t)) return 'senior';
  if (RX_JUNIOR.test(t)) return 'junior';
  // Level suffixes: "Software Engineer I" / "Nurse 1" is entry level, "II" mid.
  const tail = t.replace(/[\s,\-–]+$/, '');
  if (/(?:\s|-)(I|1)$/.test(tail)) return 'junior';
  if (/(?:\s|-)(II|2)$/.test(tail)) return 'mid';
  return fromYears(description);
}

function fromYears(description: string): Seniority {
  const y = yearsRequired(description);
  if (y === null) return 'mid';
  if (y <= 1) return 'junior';
  if (y <= 4) return 'mid';
  return 'senior';
}

// ---------------------------------------------------------------------------
// Employment type and work mode
// ---------------------------------------------------------------------------

export function employmentOf(raw: RawJob, seniority: Seniority): EmploymentType {
  if (raw.employmentType) return raw.employmentType;
  const t = raw.title;
  const d = raw.description.slice(0, 5000);
  if (seniority === 'intern' || /\b(intern(ship)?|stage|tirocinio|praktikum|werkstudent)\b/i.test(t)) return 'internship';
  if (/\b(part[- ]?time|teilzeit|tempo parziale|temps partiel|media jornada|\bPT\b)/i.test(t)) return 'part-time';
  if (/\b(contract|contractor|freelance|freelancer|1099|c2c|corp[- ]to[- ]corp)\b/i.test(t)) return 'contract';
  if (/\b(temporary|temp|seasonal|saisonnier|stagionale|befristet|fixed[- ]term|maternity cover|locum)\b/i.test(t)) return 'temporary';
  if (/\b(full[- ]?time|vollzeit|tempo pieno|temps plein)\b/i.test(d)) return 'full-time';
  if (/\b(this is a|this|a) part[- ]time (role|position|job)|\bpart[- ]time (position|role|hours)\b|\bteilzeit\b|\btempo parziale\b|\btemps partiel\b/i.test(d)) return 'part-time';
  if (/\b(this is a|a) (\d+[- ]month )?contract (role|position|opportunity|assignment)|\bcontract (length|duration)\b|\b1099\b|\bfreelance (role|position|basis)\b|\bw2 contract\b/i.test(d)) return 'contract';
  if (/\b(temporary|seasonal) (role|position|assignment|job)\b|\btempo determinato\b|\bcontrat? (a|à) dur[ée]e d[ée]termin[ée]e\b|\bcdd\b|\bbefristet\b/i.test(d)) return 'temporary';
  return 'full-time';
}

export function workModeOf(raw: RawJob): WorkMode {
  if (raw.remote) return raw.remote;
  const head = `${raw.title} | ${raw.location}`;
  if (/\bhybrid\b|ibrid[oa]|hybride|\bhíbrido\b/i.test(head)) return 'hybrid';
  if (/\b(remote|work from home|wfh|telecommute|anywhere|full remote|da remoto|t[ée]l[ée]travail|homeoffice|home office|remoto|teletrabajo)\b/i.test(head)) return 'remote';
  const d = raw.description.slice(0, 6000);
  if (/\bhybrid (role|position|work|model|schedule|setup|working|environment|arrangement)\b|\bhybrid\b.{0,40}\b(office|days?|week)\b|\b\d (days?|times) (a|per) week in (the )?office\b|\blavoro ibrido\b|\bmodalit[aà] ibrida\b|\btravail hybride\b|\bt[ée]l[ée]travail partiel\b|\bhybrides arbeiten\b|\btrabajo h[ií]brido\b/i.test(d)) {
    return 'hybrid';
  }
  if (/\b(fully remote|100% remote|remote[- ]first|remote position|remote role|this role is remote|this is a remote|work from anywhere|work from home position|full[- ]remote|full remote|100% smart working|full smart working|lavoro da remoto|completamente da remoto|t[ée]l[ée]travail (complet|total|100)|100% t[ée]l[ée]travail|100% home ?office|vollst[äa]ndig remote|komplett remote|100% remoto|teletrabajo (completo|100))\b/i.test(d)) {
    return 'remote';
  }
  if (/\bsmart working\b|\bt[ée]l[ée]travail\b|\bhome ?office\b|\bmobiles arbeiten\b|\bteletrabajo\b/i.test(d)) return 'hybrid';
  return 'onsite';
}

// ---------------------------------------------------------------------------
// Salary
// ---------------------------------------------------------------------------

const PER_YEAR: Record<Salary['period'], number> = { year: 1, month: 12, week: 52, day: 260, hour: 2080 };

export function annualise(s: Salary | null): Job['annualSalary'] {
  if (!s) return null;
  const k = PER_YEAR[s.period];
  const conv = (n: number | null) => (n === null ? null : Math.round(n * k));
  let min = conv(s.min);
  let max = conv(s.max);
  // Below a part-time minimum wage or above any plausible pay: a parse error.
  const sane = (n: number | null) => n !== null && n >= 8_000 && n <= 1_200_000;
  if (!sane(min)) min = null;
  if (!sane(max)) max = null;
  if (min === null && max === null) return null;
  if (min !== null && max !== null && max > min * 4) return null; // e.g. hourly min with yearly max
  return { min, max, currency: s.currency };
}

// ---------------------------------------------------------------------------

export function classify(raw: RawJob): Job {
  const seniority = seniorityOf(raw.title, raw.description);
  const skills = extractSkills(`${raw.title}\n${raw.description}`).slice(0, 25);
  const { employmentType: _e, remote: _r, ...rest } = raw;
  return {
    ...rest,
    category: categorise(raw.title, raw.description, raw.tags),
    seniority,
    employmentType: employmentOf(raw, seniority),
    workMode: workModeOf(raw),
    skills,
    annualSalary: annualise(raw.salary),
    sources: [raw.source],
    ...(/^(reed|smartrecruiters|greenhouse|lever|ashby):/.test(raw.id) ? { fullTextId: raw.id } : {}),
  };
}
