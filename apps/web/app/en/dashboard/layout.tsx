import { DashboardLayout, dashboardMetadata } from '@/components/views/dashboard';

export const metadata = dashboardMetadata('en');

export default function Layout({ children }: { children: React.ReactNode }) {
  return <DashboardLayout locale="en">{children}</DashboardLayout>;
}
