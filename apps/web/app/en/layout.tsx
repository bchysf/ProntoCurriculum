import type { Metadata, Viewport } from 'next';
import { RootShell, rootMetadata } from '@/components/site/RootShell';
import '../globals.css';

export const metadata: Metadata = rootMetadata('en');
export const viewport: Viewport = { themeColor: '#ffffff' };

export default function EnglishRootLayout({ children }: { children: React.ReactNode }) {
  return <RootShell locale="en">{children}</RootShell>;
}
