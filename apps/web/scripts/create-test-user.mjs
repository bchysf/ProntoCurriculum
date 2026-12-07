// Creates (or reuses) a confirmed test account for local end-to-end checks.
// Credentials are written to .env.local as TEST_USER_EMAIL / TEST_USER_PASSWORD
// and never printed. Run: node --env-file=.env.local scripts/create-test-user.mjs
import { createClient } from '@supabase/supabase-js';
import { randomBytes } from 'node:crypto';
import { readFileSync, appendFileSync } from 'node:fs';

const env = readFileSync('.env.local', 'utf8');
if (/^TEST_USER_EMAIL=/m.test(env)) { console.log('test user already configured in .env.local'); process.exit(0); }

const email = `e2e+${randomBytes(4).toString('hex')}@prontocurriculum-test.it`;
const password = randomBytes(18).toString('base64url');
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const { data, error } = await admin.auth.admin.createUser({
  email, password, email_confirm: true,
  user_metadata: { full_name: 'Test Ferraro', first_name: 'Test', last_name: 'Ferraro', e2e: true },
});
if (error) { console.error('create failed:', error.message); process.exit(1); }
appendFileSync('.env.local', `\n# Local end-to-end test account (created ${new Date().toISOString().slice(0, 10)})\nTEST_USER_ID=${data.user.id}\nTEST_USER_EMAIL=${email}\nTEST_USER_PASSWORD=${password}\n`);
console.log('created test user', data.user.id);
