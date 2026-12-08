-- The master profile. Additive only, so the release still running keeps working.
-- "app"."experiences" is no longer used; it is dropped by a later migration,
-- once no deployed release reads it.
ALTER TABLE "app"."profiles" ADD COLUMN IF NOT EXISTS "master" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."profiles" ADD COLUMN IF NOT EXISTS "locale" text DEFAULT 'it' NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."profiles" ADD COLUMN IF NOT EXISTS "target_country" text DEFAULT 'it' NOT NULL;--> statement-breakpoint
-- Seed the master profile from the legacy columns for existing accounts.
UPDATE "app"."profiles" SET "master" = jsonb_build_object(
  'personal', jsonb_build_object(
    'firstName', "first_name", 'lastName', "last_name", 'title', "headline", 'email', "email",
    'phone', "phone", 'city', "city", 'linkedin', "linkedin", 'website', "website"
  ),
  'summary', "summary",
  'education', COALESCE("education", '[]'::jsonb),
  'languages', COALESCE("languages", '[]'::jsonb),
  'skillGroups', CASE WHEN jsonb_array_length(COALESCE("skills", '[]'::jsonb)) > 0
    THEN jsonb_build_array(jsonb_build_object('id', 'legacy', 'name', '', 'skills', "skills"))
    ELSE '[]'::jsonb END
)
WHERE "master" = '{}'::jsonb;
