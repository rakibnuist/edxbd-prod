import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const base = pageMetadata({
  title: 'B2B Partner Portal Sign In | EduExpress International',
  description:
    'Dedicated sign-in for approved EduExpress International B2B partner agencies and counselors.',
  path: '/portal/login',
  noindex: true,
});

export const metadata: Metadata = {
  ...base,
  robots: { index: false, follow: false },
};

export default function PortalLoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
