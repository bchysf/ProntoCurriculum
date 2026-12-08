import type { NextConfig } from 'next';

// Public Supabase settings, accepting the names the Vercel Supabase
// integration (and the old Vite app) used.
const pick = (...keys: string[]) => keys.map((k) => process.env[k]).find(Boolean) ?? '';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_SUPABASE_URL: pick('NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_URL', 'VITE_SUPABASE_URL'),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: pick('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_ANON_KEY', 'VITE_SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_PUBLISHABLE_KEY'),
  },
  // Chromium ships as a native binary; keep it out of the bundle so the
  // PDF route can load it from node_modules at runtime.
  serverExternalPackages: ['@sparticuz/chromium', 'puppeteer-core'],
  images: { formats: ['image/avif', 'image/webp'] },
  // Two root layouts (app/(it) and app/en) leave no single layout for a 404.
  experimental: { globalNotFound: true },
};

export default nextConfig;
