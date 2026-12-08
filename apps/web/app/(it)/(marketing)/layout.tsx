import { MarketingLayout } from '@/components/views/marketing';

export default function Layout({ children }: { children: React.ReactNode }) {
  return <MarketingLayout locale="it">{children}</MarketingLayout>;
}
