import { DashboardLayout, dashboardMetadata } from '@/components/views/dashboard';

export const metadata = dashboardMetadata('it');

export default function Layout({ children }: { children: React.ReactNode }) {
  return <DashboardLayout locale="it">{children}</DashboardLayout>;
}
