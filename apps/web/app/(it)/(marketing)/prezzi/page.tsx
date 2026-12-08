import { PricingView, pricingMetadata } from '@/components/views/marketing';

export const metadata = pricingMetadata('it');

export default function Page() {
  return <PricingView locale="it" />;
}
