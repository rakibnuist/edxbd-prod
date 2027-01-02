import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const base = pageMetadata({
  title: 'Staff Sign In | EduExpress International',
  description:
    'Internal sign-in for EduExpress International administrators, admissions officers, and staff counselors.',
  path: '/login',
  noindex: true,
});

export const metadata: Metadata = {
  ...base,
  robots: { index: false, follow: false },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
