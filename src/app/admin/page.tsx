import type { Metadata } from 'next';
import AdminApp from '@/components/AdminApp';

export const metadata: Metadata = {
  title: 'Admin · JOIN dos Dados',
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminApp />;
}
