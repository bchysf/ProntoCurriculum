-- profiles.id is the Supabase auth user id; deleting the auth user deletes everything.
ALTER TABLE "app"."profiles" ADD CONSTRAINT "profiles_auth_user_fk" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
--> statement-breakpoint
-- Server code is the only door. Keep the schema invisible to the anon/authenticated API roles.
REVOKE ALL ON SCHEMA "app" FROM anon, authenticated;
--> statement-breakpoint
ALTER TABLE "app"."profiles" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "app"."experiences" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "app"."resumes" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "app"."applications" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "app"."cover_letters" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "app"."credits_ledger" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "app"."referrals" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "app"."public_profiles" ENABLE ROW LEVEL SECURITY;
