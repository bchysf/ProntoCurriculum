import { z } from 'zod';
import { authed, body } from '@/lib/api';
import { onboard } from '@/lib/auth/onboard';
import { mergeCvIntoProfile, ProfileItemSchema, ProfilePutSchema, saveProfile, upsertProfileEntry } from '@/lib/profile/repo';
import { ResumeDataSchema } from '@/lib/resume/schema';

/* PUT: the profile page autosaves the whole master profile.
   PATCH: one experience or education item written back from a CV.
   POST: "Add to profile" from a CV or an import, adding only what is missing. */

export const PUT = authed(async (req, { user }) => {
  const { profile, baseUpdatedAt, force } = await body(req, ProfilePutSchema);
  await onboard(user);
  return saveProfile(user.id, profile, { baseUpdatedAt, force });
});

export const PATCH = authed(async (req, { user }) => {
  const entry = await body(req, ProfileItemSchema);
  await onboard(user);
  return upsertProfileEntry(user.id, entry);
});

export const POST = authed(async (req, { user }) => {
  const { cv } = await body(req, z.object({ cv: ResumeDataSchema }));
  await onboard(user);
  return mergeCvIntoProfile(user.id, cv);
});
