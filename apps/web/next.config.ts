import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Chromium ships as a native binary; keep it out of the bundle so the
  // PDF route can load it from node_modules at runtime.
  serverExternalPackages: ['@sparticuz/chromium', 'puppeteer-core'],
  images: { formats: ['image/avif', 'image/webp'] },
};

export default nextConfig;
