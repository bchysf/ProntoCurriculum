import type { CvLang } from '@/lib/resume/schema';

/* Document labels, in the CV's own language (independent of the UI
   language). Ported from the old CVPreview CV_LABELS, extended for the new
   sections and the Italian public-administration format. */
export type Labels = {
  profile: string; experience: string; experienceEuro: string; education: string; educationEuro: string;
  skills: string; languages: string; contacts: string; certifications: string;
  email: string; phone: string; city: string; linkedin: string; website: string;
  birthDate: string; nationality: string; personalInfo: string;
  present: string; grade: string; privacyClause: string; selfDeclaration: string;
  native: string; place: string; dateLabel: string; signature: string;
};

export const LABELS: Record<CvLang, Labels> = {
  IT: {
    profile: 'Profilo professionale', experience: 'Esperienze lavorative', experienceEuro: 'Esperienza lavorativa',
    education: 'Formazione', educationEuro: 'Istruzione e formazione',
    skills: 'Competenze', languages: 'Lingue', contacts: 'Contatti', certifications: 'Certificazioni',
    email: 'E-mail', phone: 'Telefono', city: 'Residenza', linkedin: 'LinkedIn', website: 'Sito web',
    birthDate: 'Data di nascita', nationality: 'Nazionalità', personalInfo: 'Informazioni personali',
    present: 'Presente', grade: 'Voto',
    privacyClause: 'Autorizzo il trattamento dei miei dati personali ai sensi del D.Lgs. 196/2003 e del Regolamento UE 2016/679 (GDPR).',
    selfDeclaration: 'Il/La sottoscritto/a, consapevole delle sanzioni penali previste dall’art. 76 del D.P.R. 445/2000 in caso di dichiarazioni mendaci, dichiara che le informazioni riportate nel presente curriculum corrispondono al vero ai sensi degli artt. 46 e 47 del medesimo decreto.',
    native: 'Madrelingua', place: 'Luogo', dateLabel: 'Data', signature: 'Firma',
  },
  EN: {
    profile: 'Professional profile', experience: 'Work experience', experienceEuro: 'Work experience',
    education: 'Education', educationEuro: 'Education and training',
    skills: 'Skills', languages: 'Languages', contacts: 'Contacts', certifications: 'Certifications',
    email: 'E-mail', phone: 'Phone', city: 'Location', linkedin: 'LinkedIn', website: 'Website',
    birthDate: 'Date of birth', nationality: 'Nationality', personalInfo: 'Personal information',
    present: 'Present', grade: 'Grade',
    privacyClause: 'I hereby authorize the processing of my personal data pursuant to EU Regulation 2016/679 (GDPR).',
    selfDeclaration: 'I declare that the information contained in this curriculum vitae is true and accurate.',
    native: 'Native', place: 'Place', dateLabel: 'Date', signature: 'Signature',
  },
  FR: {
    profile: 'Profil professionnel', experience: 'Expériences professionnelles', experienceEuro: 'Expérience professionnelle',
    education: 'Formation', educationEuro: 'Éducation et formation',
    skills: 'Compétences', languages: 'Langues', contacts: 'Contacts', certifications: 'Certifications',
    email: 'E-mail', phone: 'Téléphone', city: 'Lieu', linkedin: 'LinkedIn', website: 'Site web',
    birthDate: 'Date de naissance', nationality: 'Nationalité', personalInfo: 'Informations personnelles',
    present: "Aujourd'hui", grade: 'Note',
    privacyClause: "J'autorise le traitement de mes données personnelles conformément au Règlement UE 2016/679 (RGPD).",
    selfDeclaration: 'Je certifie que les informations contenues dans ce curriculum vitae sont exactes.',
    native: 'Langue maternelle', place: 'Lieu', dateLabel: 'Date', signature: 'Signature',
  },
  DE: {
    profile: 'Berufliches Profil', experience: 'Berufserfahrung', experienceEuro: 'Berufserfahrung',
    education: 'Ausbildung', educationEuro: 'Bildung und Ausbildung',
    skills: 'Kompetenzen', languages: 'Sprachen', contacts: 'Kontakt', certifications: 'Zertifizierungen',
    email: 'E-Mail', phone: 'Telefon', city: 'Wohnort', linkedin: 'LinkedIn', website: 'Website',
    birthDate: 'Geburtsdatum', nationality: 'Staatsangehörigkeit', personalInfo: 'Persönliche Angaben',
    present: 'Heute', grade: 'Note',
    privacyClause: 'Ich erkläre mich mit der Verarbeitung meiner personenbezogenen Daten gemäß EU-Verordnung 2016/679 (DSGVO) einverstanden.',
    selfDeclaration: 'Ich versichere, dass die Angaben in diesem Lebenslauf der Wahrheit entsprechen.',
    native: 'Muttersprache', place: 'Ort', dateLabel: 'Datum', signature: 'Unterschrift',
  },
  ES: {
    profile: 'Perfil profesional', experience: 'Experiencia laboral', experienceEuro: 'Experiencia laboral',
    education: 'Formación', educationEuro: 'Educación y formación',
    skills: 'Competencias', languages: 'Idiomas', contacts: 'Contacto', certifications: 'Certificaciones',
    email: 'E-mail', phone: 'Teléfono', city: 'Ubicación', linkedin: 'LinkedIn', website: 'Sitio web',
    birthDate: 'Fecha de nacimiento', nationality: 'Nacionalidad', personalInfo: 'Información personal',
    present: 'Actualidad', grade: 'Nota',
    privacyClause: 'Autorizo el tratamiento de mis datos personales conforme al Reglamento UE 2016/679 (RGPD).',
    selfDeclaration: 'Declaro que la información contenida en este currículum es veraz.',
    native: 'Lengua materna', place: 'Lugar', dateLabel: 'Fecha', signature: 'Firma',
  },
  PT: {
    profile: 'Perfil profissional', experience: 'Experiência profissional', experienceEuro: 'Experiência profissional',
    education: 'Formação', educationEuro: 'Educação e formação',
    skills: 'Competências', languages: 'Idiomas', contacts: 'Contactos', certifications: 'Certificações',
    email: 'E-mail', phone: 'Telefone', city: 'Localização', linkedin: 'LinkedIn', website: 'Website',
    birthDate: 'Data de nascimento', nationality: 'Nacionalidade', personalInfo: 'Informação pessoal',
    present: 'Atualidade', grade: 'Nota',
    privacyClause: 'Autorizo o tratamento dos meus dados pessoais nos termos do Regulamento UE 2016/679 (RGPD).',
    selfDeclaration: 'Declaro que as informações constantes deste currículo são verdadeiras.',
    native: 'Língua materna', place: 'Local', dateLabel: 'Data', signature: 'Assinatura',
  },
};

const NATIVE = /^(native|madrelingua|langue maternelle|muttersprache|nativo|nativa|lengua materna|língua materna)/i;

/** A language level as printed on the CV: "native" in any language becomes the
 *  CV language's word for it; CEFR codes and free text are left as written. */
export const levelLabel = (level: string, L: Labels) => (NATIVE.test(level.trim()) ? L.native : level.trim());
