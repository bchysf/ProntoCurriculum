import type { MetadataRoute } from 'next';
import { PRIVATE_PREFIXES } from '@/lib/i18n/routes';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.prontocurriculum.it').replace(/\/$/, '');

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/api/', '/auth/', '/render/', '/dev/', ...PRIVATE_PREFIXES] }],
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}
