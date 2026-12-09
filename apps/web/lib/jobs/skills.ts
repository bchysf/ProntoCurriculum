import 'server-only';

import { escapeRegExp } from './text';

/* Hard-skill dictionary shared by the job classifier and the CV matcher.
   Each entry is "Canonical|alias|alias". The canonical name also matches.
   A leading "!" makes that name case-sensitive (short acronyms such as "RN"
   or "SOC" that would otherwise match ordinary words). A leading "=" on the
   canonical name makes it a display name only ("=Go|golang": the bare word
   "go" is not a skill). Matching is on word boundaries, so "Java" does not
   match "JavaScript". */

const ENTRIES = `
JavaScript|js|ecmascript|es6
TypeScript
Python|python3
Java|java 8|java 11|java 17|java 21
Kotlin
!Swift|swiftui
Objective-C|objective c|objc
C++|cpp|!C/C++
C#|c sharp|csharp
=C|c language|c programming|!ANSI C|embedded c
=Go|golang|go lang|go developer|go engineer|go programming
Rust|rustlang
Ruby
Ruby on Rails|rails|ror
PHP
Laravel
Symfony
Scala
Elixir
Erlang
Haskell
Clojure
Perl
=R|r programming|rstudio|r language
MATLAB
=Julia|julia language
Dart
Flutter
Lua
Bash|shell scripting|shell script|zsh
PowerShell
SQL|t-sql|tsql|pl/sql|plsql
NoSQL
GraphQL
HTML|html5
CSS|css3
Sass|scss
Tailwind CSS|tailwind|tailwindcss
!Bootstrap
=React|react.js|reactjs|!React
React Native
Next.js|nextjs
Vue.js|vue|vuejs|nuxt|nuxt.js
Angular|angularjs
Svelte|sveltekit
jQuery
Redux
Node.js|nodejs|!Node
Express.js|expressjs
NestJS|nest.js
Deno
Django
Flask
FastAPI
=Spring|spring boot|springboot|spring framework|spring mvc
!Hibernate
.NET|dotnet|.net core|asp.net|asp.net core
Entity Framework
!Unity|unity3d|unity engine
Unreal Engine|unreal|ue5
WebAssembly|wasm
WebGL
Three.js|threejs
gRPC
REST APIs|rest api|restful|rest apis|restful apis
Microservices|microservice
Event-driven architecture|event driven
OAuth|oauth2|oauth 2.0
OpenID Connect|oidc
WebSockets|websocket
Kafka|apache kafka
RabbitMQ
Redis
Memcached
PostgreSQL|postgres|postgresql
MySQL
MariaDB
SQLite
Oracle Database|oracle db|oracle database
Microsoft SQL Server|sql server|mssql
MongoDB|mongo
Apache Cassandra|!Cassandra
DynamoDB
Elasticsearch|elastic search|opensearch
Neo4j
Firebase
Supabase
Prisma
Snowflake
BigQuery|google bigquery
Redshift|amazon redshift
Databricks
Apache Spark|!Spark|pyspark
Hadoop|hdfs
Apache Hive|!Hive
Apache Airflow|!Airflow
!dbt|data build tool
Apache Flink|!Flink
Apache Beam
ETL|elt|etl pipelines
Data warehousing|data warehouse|data warehousing
Data modeling|data modelling|dimensional modeling
Pandas
NumPy
SciPy
scikit-learn|sklearn|scikit learn
TensorFlow
PyTorch
Keras
XGBoost
LightGBM
Hugging Face|huggingface|transformers library
LangChain
LlamaIndex
OpenAI API|openai api
Machine learning|!ML|machine-learning
Deep learning|deep-learning
NLP|natural language processing
Computer vision
LLMs|llm|large language models|large language model
Generative AI|genai|generative ai
MLOps
Reinforcement learning
Statistics|statistical analysis|statistical modeling
A/B testing|ab testing|split testing|experimentation
Jupyter|jupyter notebook|jupyter notebooks
Tableau
Power BI|powerbi|power-bi
Looker|looker studio|google data studio
Qlik|qlikview|qlik sense
Metabase
Mode Analytics
=Excel|microsoft excel|ms excel|advanced excel|excel spreadsheets|!Excel
VBA|excel vba
Google Sheets
SAS
SPSS
Stata
Alteryx
AWS|amazon web services
Azure|microsoft azure
Google Cloud|gcp|google cloud platform
AWS Lambda|lambda functions
Amazon S3|s3
Amazon EC2|ec2
Docker
Kubernetes|k8s
!Helm|helm charts
Terraform
Ansible
Puppet
Pulumi
CloudFormation|aws cloudformation
Jenkins
GitHub Actions
GitLab CI|gitlab ci/cd
CircleCI
CI/CD|ci cd|continuous integration|continuous delivery|continuous deployment
Git|github|gitlab|bitbucket
Linux|unix|ubuntu|red hat|rhel
Windows Server
Nginx
Apache HTTP Server|apache httpd
Prometheus
Grafana
Datadog
Splunk
New Relic
ELK Stack|elk|kibana|logstash
Observability
Site reliability engineering|sre|site reliability
Computer networking|tcp/ip|!DNS|!DHCP|routing and switching|network administration
Cisco|ccna|ccnp
VMware|vsphere
Active Directory
Microsoft 365|office 365|o365
Intune
ServiceNow
Jira
Confluence
Agile|agile methodologies
Scrum|scrum master
Kanban
Cybersecurity|cyber security|information security|infosec
Penetration testing|pen testing|pentesting|ethical hacking
SIEM
!SOC|security operations center
IAM|identity and access management
Zero Trust
Cryptography|encryption
Network security|firewalls
OWASP
ISO 27001|iso27001
SOC 2|soc2
NIST
CISSP
CISM
CompTIA Security+|security+
CEH|certified ethical hacker
AWS Certified|aws certification|aws solutions architect
Selenium
!Cypress|cypress.io
Playwright
Jest
JUnit
pytest
Test automation|automated testing|automation testing
Unit testing|unit tests
!QA|quality assurance
Postman
Appium
LoadRunner|jmeter|load testing|performance testing
iOS|ios development
Android|android development
Xcode
Android Studio
Embedded systems|embedded software|firmware
RTOS
FPGA|verilog|vhdl
PLC|plc programming
SCADA
Robotics|!ROS|robot operating system
Blockchain|web3
Solidity
Figma
!Sketch
Adobe XD
Adobe Photoshop|photoshop
Adobe Illustrator|illustrator
Adobe InDesign|indesign
Adobe After Effects|after effects
Adobe Premiere Pro|premiere pro|premiere
Adobe Creative Suite|adobe creative cloud|creative suite|creative cloud
Final Cut Pro|final cut
DaVinci Resolve
!Blender
Cinema 4D|!C4D
Autodesk Maya
Canva
UX research|user research|usability testing
Wireframing|wireframes
Prototyping|prototypes
Design systems|design system
Interaction design
Accessibility|wcag|a11y
Typography
Motion design|motion graphics
Product management
Product roadmap|roadmapping
User stories
Product analytics
Amplitude
Mixpanel
Google Analytics|ga4|universal analytics
Google Tag Manager
SEO|search engine optimization|search engine optimisation
SEM|search engine marketing
Google Ads|adwords|google adwords
Meta Ads|facebook ads|instagram ads|meta ads manager
LinkedIn Ads
TikTok Ads
Programmatic advertising|programmatic buying
PPC|pay per click|paid search
Paid social
Content marketing
Copywriting
Email marketing
Marketing automation
HubSpot
Marketo
Salesforce Marketing Cloud|pardot|marketing cloud
Mailchimp
Klaviyo
!Braze
!Iterable
Hootsuite
Sprout Social
Social media marketing|social media management
Influencer marketing
Affiliate marketing
Growth marketing|growth hacking
CRO|conversion rate optimization|conversion rate optimisation
Brand management|branding
Public relations|media relations
Market research
Semrush
Ahrefs
WordPress
Shopify
Webflow
Magento|adobe commerce
WooCommerce
Salesforce|sfdc|salesforce crm
Salesforce Administrator|salesforce admin
!Apex|salesforce apex
Microsoft Dynamics|dynamics 365|dynamics crm
Zoho CRM|zoho
Pipedrive
Outreach.io
Salesloft
Gong
ZoomInfo
LinkedIn Sales Navigator|sales navigator
Cold calling
B2B sales|b2b
SaaS sales
Account management
Business development
Lead generation
Negotiation
CRM|customer relationship management
Zendesk
Intercom
Freshdesk
Gainsight
Customer success
Technical support|tech support|help desk|helpdesk
ITIL
!SAP|sap erp|sap s/4hana|s/4hana|sap fico|sap mm|sap sd
Oracle ERP|oracle fusion|oracle e-business suite|oracle financials
NetSuite|oracle netsuite
!Workday
QuickBooks|quickbooks online
Xero
!Sage|sage intacct|sage 50
Microsoft Dynamics GP|dynamics gp
Bloomberg Terminal
FactSet
Capital IQ|s&p capital iq
Financial modeling|financial modelling
Financial analysis
FP&A|financial planning and analysis
Budgeting
Forecasting
Valuation|dcf
Accounts payable|!A/P
Accounts receivable|!A/R
General ledger
Bookkeeping
Payroll
Auditing|audit|internal audit|external audit
Tax preparation|taxation|tax returns|tax compliance
GAAP|us gaap
IFRS
SOX|sarbanes-oxley|sarbanes oxley
CPA|certified public accountant
CFA|chartered financial analyst
ACCA
CMA|certified management accountant
Chartered Accountant|cpa canada|!CPA, CA
FRM
Series 7|series 63|series 65|finra
Risk management
Regulatory compliance|compliance management|compliance monitoring
AML|anti-money laundering|kyc|know your customer
Underwriting
Actuarial|actuarial science
Treasury
Investment banking
Private equity
Portfolio management
Trading
=Recruiting|full-cycle recruiting|full cycle recruiting|technical recruiting|talent acquisition|recruitment
Sourcing|candidate sourcing
Applicant tracking systems|!ATS|applicant tracking system
Greenhouse ATS
Lever ATS
Workday HCM
BambooHR
ADP|adp workforce now
SuccessFactors|sap successfactors
HRIS
Onboarding
Employee relations
Compensation and benefits|comp and benefits|total rewards
Performance management
Learning and development|l&d
Labor law|employment law
SHRM-CP|shrm-scp|shrm
CIPD
!PHR|!SPHR
Contract law
Litigation
Legal research
Contract drafting|contract negotiation
Corporate law
Intellectual property|ip law|patents
GDPR
CCPA
Privacy law|data privacy|data protection
Paralegal
Bar admission|admitted to the bar|bar license
eDiscovery|e-discovery
Westlaw
LexisNexis
Project management
PMP|project management professional
PRINCE2
Six Sigma|lean six sigma|six sigma green belt|six sigma black belt
Lean manufacturing|lean principles|lean methodology
Kaizen
Process improvement|continuous improvement
Operations management
Supply chain management|supply chain|scm
Procurement|purchasing|sourcing and procurement
Inventory management|inventory control
Logistics
Warehouse management|wms|warehouse management system
Forklift|forklift certification|forklift license|forklift operator
Reach truck
Pallet jack
Shipping and receiving
Order picking|picking and packing|pick and pack
Freight|freight forwarding
Fleet management
Route planning
CDL|!CDL-A|!CDL A|class a cdl|commercial driver's license|commercial driver license
DOT regulations|dot compliance
HAZMAT|hazmat endorsement
Customs|customs brokerage|customs clearance
Import/export|import export
Demand planning
S&OP|sales and operations planning
ERP|enterprise resource planning
MRP
AutoCAD
SolidWorks
CATIA
Revit
PTC Creo
Autodesk Inventor
Fusion 360
ANSYS
Abaqus
COMSOL
Simulink
LabVIEW
GD&T|geometric dimensioning and tolerancing
FEA|finite element analysis
CFD|computational fluid dynamics
=CAD|computer-aided design|cad software|cad drawings|cad design|2d cad|3d cad|cad modeling|cad modelling
!CAM|computer-aided manufacturing
CNC|cnc machining|cnc programming
3D printing|additive manufacturing
PCB design|altium|altium designer|kicad|orcad
Circuit design|analog design|digital design
Power systems|power electronics
HVAC|heating ventilation and air conditioning
Mechanical design
Structural engineering|structural analysis
Civil 3D|autocad civil 3d
BIM|building information modeling
Surveying|land surveying
Geotechnical engineering|geotechnical
Environmental compliance|epa regulations
PE license|professional engineer|!P.Eng|!EIT|engineer in training
Quality control|!QC
ISO 9001|iso9001
FMEA
Root cause analysis|rca|8d
Process validation|iq/oq/pq|computer system validation
GMP|cgmp|good manufacturing practice
GLP|good laboratory practice
FDA regulations|fda|21 cfr
HACCP
OSHA|osha 10|osha 30
Electrical wiring|wiring
Journeyman electrician|journeyman license|journeyperson
Master electrician
Red Seal|red seal certification
Electrical code|!NEC|national electrical code|canadian electrical code
Plumbing
Pipefitting|pipefitter
Welding|mig welding|tig welding|stick welding|aws certified welder
Carpentry
Blueprint reading|blueprints|reading blueprints
Power tools|hand tools
Preventive maintenance|preventative maintenance
Troubleshooting
Hydraulics|pneumatics
Refrigeration|epa 608|epa section 608
Boiler|boiler operation
Diesel mechanics|diesel technician|diesel engines
Automotive repair|auto repair|ase certified|ase certification
Painting|drywall
Roofing
Masonry
Heavy equipment|heavy equipment operation|excavator|backhoe|bulldozer
Crane operation|crane operator|nccco
Scaffolding
Lockout/tagout|loto|lockout tagout
First aid|first aid certification
CPR|cpr certification
BLS|basic life support
ACLS|advanced cardiac life support
!PALS|pediatric advanced life support
NRP|neonatal resuscitation
TNCC
!RN|registered nurse|rn license|nclex|nclex-rn
!LPN|!LVN|licensed practical nurse|licensed vocational nurse|rpn|registered practical nurse
!NP|nurse practitioner|!APRN|!FNP
!CNA|certified nursing assistant|nursing assistant
!PSW|personal support worker
!HCA|health care aide|healthcare aide
!EMT|emt-b|emergency medical technician
Paramedic
Phlebotomy|phlebotomist
EKG|ecg|electrocardiogram
Patient care
Medication administration
Wound care
Telemetry nursing|telemetry unit|!Tele RN
ICU|intensive care|critical care
Emergency department|emergency room|er nursing
Med-surg|medical-surgical|med surg
Labor and delivery|l&d nursing
Pediatrics|paediatrics|pediatric
Oncology
Dialysis
Operating room|perioperative
Home health|home care
Long-term care|ltc|long term care
Behavioral health|psychiatric nursing|mental health nursing|mental health counseling|psychiatric care
EHR|electronic health records|emr|electronic medical records
!Epic|epic systems|epic ehr|epic emr
Cerner|oracle health
Meditech
HIPAA
Medical coding|icd-10|cpt coding|icd10
Medical billing
Medical terminology
Physical therapy|physiotherapy|!DPT
Occupational therapy|!OTR
Speech-language pathology|slp|speech therapy
Respiratory therapy|respiratory therapist|!RRT
Radiology|radiologic technology|x-ray|!ARRT
MRI
CT scan|computed tomography
Ultrasound|sonography|!RDMS
Pharmacy|pharmacist|!PharmD
Pharmacy technician|!CPhT
Clinical research|clinical trials|good clinical practice
Dental hygiene|dental hygienist
Dental assisting|dental assistant
Veterinary|veterinary technician|vet tech
Lab techniques|laboratory techniques
PCR|qpcr|rt-pcr
Cell culture
!ELISA
Western blot
Flow cytometry
CRISPR
Mass spectrometry|lc-ms|gc-ms
HPLC
Chromatography
Microscopy
Bioinformatics
Genomics|ngs|next-generation sequencing
Molecular biology
Biostatistics
Chemistry|analytical chemistry|organic chemistry
Teaching
Curriculum development|curriculum design
Lesson planning
Classroom management
Special education|sped|special needs education
ESL|tefl|tesol|celta|english as a second language
Teaching license|teaching certificate|teacher certification|teaching credential
Early childhood education|early childhood educator
Tutoring
Instructional design|instructional designer
LMS|learning management system|moodle|canvas lms|blackboard learn
E-learning|elearning|articulate storyline|articulate 360
Food safety|servsafe|food handler|food handlers certificate|food safe
Food preparation|food prep
Culinary arts|culinary
Line cook|cooking
Baking|pastry
Bartending|mixology
Barista|espresso
POS systems|!POS|point of sale|square pos|toast pos
Cash handling
Customer service
Hospitality
Front desk|reception
Housekeeping
Event planning|event management
Opera PMS|oracle opera|property management system
Merchandising|visual merchandising
Retail sales
Loss prevention
Stock management|stocking|restocking
Store operations
Data entry
Microsoft Office|ms office|office suite
Microsoft Word|ms word
Microsoft PowerPoint|powerpoint|ms powerpoint
Microsoft Outlook|ms outlook|!Outlook
Google Workspace|g suite|gsuite
Calendar management|diary management
Travel coordination|travel arrangements|travel booking
Expense reports|expense management|concur|sap concur
Typing speed|!WPM
Transcription
Office management|office administration
Records management|filing
Bilingual|bilingual french|bilingual spanish
Video editing
Video production
Photography
Audio editing|audio production|pro tools
Journalism
Copy editing|copyediting|proofreading|copy editor
Content writing|content creation
Technical writing|technical documentation
Storytelling
Podcasting
Broadcasting
AP Style|ap stylebook
CMS|content management system
Translation|translator|localization|localisation
Public speaking|presentation skills
Stakeholder management
Change management
Vendor management
Budget management
Strategic planning
Data analysis|data analytics
Business intelligence
Business analysis|business analyst|requirements gathering
Process mapping|bpmn
UML
Data visualization|data visualisation|dashboards
Data governance
Data quality
Master data management|mdm
`;

export type SkillEntry = { name: string; aliases: string[] };

export const SKILLS: readonly SkillEntry[] = (() => {
  const seen = new Set<string>();
  const out: SkillEntry[] = [];
  for (const line of ENTRIES.split('\n')) {
    const parts = line.split('|').map((s) => s.trim()).filter(Boolean);
    if (parts.length === 0) continue;
    const name = parts[0]!.replace(/^[!=]/, '');
    if (seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    // "=Name" is a display name only; it does not match by itself.
    out.push({ name, aliases: parts[0]!.startsWith('=') ? parts.slice(1) : parts });
  }
  return out;
})();

type Matcher = { re: RegExp; lookup: Map<string, string> };

function build(caseSensitive: boolean): Matcher {
  const lookup = new Map<string, string>();
  for (const s of SKILLS) {
    for (const raw of s.aliases) {
      const cs = raw.startsWith('!');
      if (cs !== caseSensitive) continue;
      const alias = raw.replace(/^!/, '');
      const key = caseSensitive ? alias : alias.toLowerCase();
      if (!lookup.has(key)) lookup.set(key, s.name);
    }
  }
  const alts = [...lookup.keys()].sort((a, b) => b.length - a.length).map(escapeRegExp);
  // Word boundaries that understand "C++", "C#", ".NET", "Node.js".
  const re = new RegExp(`(?<![\\p{L}\\p{N}_])(?:${alts.join('|')})(?![\\p{L}\\p{N}_+#]|\\.[\\p{L}\\p{N}])`, caseSensitive ? 'gu' : 'giu');
  return { re, lookup };
}

let matchers: [Matcher, Matcher] | null = null;
const VERB_USE = /^\s+(at|in|to|as|quickly)\b/i;

/** Canonical skill names found in free text (job ad or CV), in order of first
    appearance, without duplicates. */
export function extractSkills(text: string): string[] {
  if (!text) return [];
  matchers ??= [build(false), build(true)];
  const found = new Map<string, number>();
  for (const [i, m] of matchers.entries()) {
    for (const hit of text.matchAll(m.re)) {
      const key = i === 0 ? hit[0].toLowerCase() : hit[0];
      const name = m.lookup.get(key);
      if (!name || found.has(name)) continue;
      const at = hit.index ?? 0;
      // "Excel at", "React to": the verb, not the tool.
      if (VERB_USE.test(text.slice(at + hit[0].length, at + hit[0].length + 6)) && /^(excel|react)$/i.test(hit[0])) continue;
      found.set(name, at);
    }
  }
  return [...found.entries()].sort((a, b) => a[1] - b[1]).map(([n]) => n);
}
