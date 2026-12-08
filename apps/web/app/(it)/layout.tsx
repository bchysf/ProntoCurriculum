import type { Metadata, Viewport } from 'next';
import { RootShell, rootMetadata } from '@/components/site/RootShell';
import '../globals.css';

export const metadata: Metadata = rootMetadata('it');
export const viewport: Viewport = { themeColor: '#ffffff' };

export default function ItalianRootLayout({ children }: { children: React.ReactNode }) {
  return <RootShell locale="it">{children}</RootShell>;
}
