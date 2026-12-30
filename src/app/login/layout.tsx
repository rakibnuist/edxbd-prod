import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const base = pageMetadata({
  title: 'Sign In | EduExpress International',
  description:
    'Unified authentication for EduExpress International administrators, staff counselors, and approved B2B partner agencies.',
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
