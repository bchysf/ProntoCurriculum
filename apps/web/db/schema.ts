import {
  pgSchema, uuid, text, jsonb, timestamp, integer, boolean, index, uniqueIndex, varchar,
} from 'drizzle-orm/pg-core';
import type { ResumeData, Design } from '@/lib/resume/schema';

/* v4 lives in its own Postgres schema so it can share the Supabase project
   with the old app until cutover without touching its tables. Not exposed
   to PostgREST: all access goes through server code that scopes every query
   to the signed-in user (see db/index.ts `forUser`). */
export const app = pgSchema('app');

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull().$onUpdate(() => new Date()),
};

// id = auth.users.id
export const profiles = app.table('profiles', {
  id: uuid('id').primaryKey(),
  email: text('email').notNull(),
  firstName: text('first_name').default('').notNull(),
  lastName: text('last_name').default('').notNull(),
  headline: text('headline').default('').notNull(),
  phone: text('phone').default('').notNull(),
  city: text('city').default('').notNull(),
  linkedin: text('linkedin').default('').notNull(),
  website: text('website').default('').notNull(),
  summary: text('summary').default('').notNull(),
  skills: jsonb('skills').$type<string[]>().default([]).notNull(),
  education: jsonb('education').$type<ResumeData['education']>().default([]).notNull(),
  languages: jsonb('languages').$type<ResumeData['languages']>().default([]).notNull(),
  referralCode: varchar('referral_code', { length: 12 }).notNull().unique(),
  welcomedAt: timestamp('welcomed_at', { withTimezone: true }),
  ...timestamps,
});

// Master archive of experiences, reused across resumes.
export const experiences = app.table('experiences', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
  role: text('role').notNull(),
  company: text('company').notNull(),
  city: text('city').default('').notNull(),
  from: text('from').default('').notNull(),
  to: text('to').default('').notNull(),
  description: text('description').default('').notNull(),
  skills: jsonb('skills').$type<string[]>().default([]).notNull(),
  ...timestamps,
}, (t) => [index('experiences_user_idx').on(t.userId)]);

export const resumes = app.table('resumes', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  data: jsonb('data').$type<ResumeData>().notNull(),
  design: jsonb('design').$type<Design>().notNull(),
  kind: text('kind', { enum: ['base', 'tailored'] }).default('base').notNull(),
  // For tailored resumes: the job they were tailored to.
  jobTitle: text('job_title'),
  jobCompany: text('job_company'),
  jobDescription: text('job_description'),
  matchScore: integer('match_score'),
  parentId: uuid('parent_id'),
  ...timestamps,
}, (t) => [index('resumes_user_idx').on(t.userId, t.updatedAt)]);

export const APPLICATION_STATUSES = ['wishlist', 'applied', 'interview', 'offer', 'rejected'] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const applications = app.table('applications', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
  resumeId: uuid('resume_id').references(() => resumes.id, { onDelete: 'set null' }),
  coverLetterId: uuid('cover_letter_id'),
  company: text('company').notNull(),
  role: text('role').notNull(),
  url: text('url').default('').notNull(),
  location: text('location').default('').notNull(),
  status: text('status', { enum: APPLICATION_STATUSES }).default('wishlist').notNull(),
  position: integer('position').default(0).notNull(), // order inside a kanban column
  notes: text('notes').default('').notNull(),
  appliedAt: timestamp('applied_at', { withTimezone: true }),
  ...timestamps,
}, (t) => [index('applications_user_idx').on(t.userId, t.status)]);

export type CoverLetterBody = {
  recipient: string; opening: string; body: string[]; closing: string; signOff: string;
};

export const coverLetters = app.table('cover_letters', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
  resumeId: uuid('resume_id').references(() => resumes.id, { onDelete: 'set null' }),
  company: text('company').default('').notNull(),
  role: text('role').default('').notNull(),
  tone: text('tone').default('professionale').notNull(),
  lang: text('lang').default('IT').notNull(),
  content: jsonb('content').$type<CoverLetterBody>().notNull(),
  ...timestamps,
}, (t) => [index('cover_letters_user_idx').on(t.userId)]);

/* Append-only. Balance = sum(delta). Spending inserts a -1 row inside a
   transaction that first locks the user's rows, so two concurrent exports
   cannot both spend the last credit. */
export const LEDGER_REASONS = ['trial', 'purchase', 'referral', 'admin', 'spend'] as const;
export const creditsLedger = app.table('credits_ledger', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
  delta: integer('delta').notNull(),
  reason: text('reason', { enum: LEDGER_REASONS }).notNull(),
  // Stripe checkout session id, referral id, resume id... Unique per reason
  // so a replayed webhook cannot credit twice.
  ref: text('ref'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index('ledger_user_idx').on(t.userId),
  uniqueIndex('ledger_reason_ref_uq').on(t.reason, t.ref),
]);

// One row per invitee: a person can only ever be referred once.
export const referrals = app.table('referrals', {
  id: uuid('id').primaryKey().defaultRandom(),
  referrerId: uuid('referrer_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
  inviteeId: uuid('invitee_id').notNull().unique().references(() => profiles.id, { onDelete: 'cascade' }),
  rewardedAt: timestamp('rewarded_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const publicProfiles = app.table('public_profiles', {
  userId: uuid('user_id').primaryKey().references(() => profiles.id, { onDelete: 'cascade' }),
  slug: varchar('slug', { length: 40 }).notNull().unique(),
  published: boolean('published').default(false).notNull(),
  resumeId: uuid('resume_id').references(() => resumes.id, { onDelete: 'set null' }),
  headline: text('headline').default('').notNull(),
  bio: text('bio').default('').notNull(),
  ...timestamps,
});
