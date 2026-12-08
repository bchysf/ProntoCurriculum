import { PricingView, pricingMetadata } from '@/components/views/marketing';

export const metadata = pricingMetadata('en');

export default function Page() {
  return <PricingView locale="en" />;
}
