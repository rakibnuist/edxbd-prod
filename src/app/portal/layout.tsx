import type { Metadata } from 'next';
import React from 'react';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { resolvePortalBrand } from '@/lib/b2b-portal/branding';

export async function generateMetadata(): Promise<Metadata> {
  const user = await getSessionUser().catch(() => null);
  const brand = resolvePortalBrand({
    branding: user?.branding,
    agencyName: user?.agencyName,
  });

  if (brand.isWhiteLabel) {
    return {
      title: {
        default: `${brand.brandName} | ${brand.tagline}`,
        template: `%s | ${brand.brandName}`,
      },
      description: `${brand.brandName} — ${brand.tagline}. Student applications, program matcher, visa tracking, and admissions workspace.`,
      robots: {
        index: false,
        follow: false,
        nocache: true,
        googleBot: { index: false, follow: false },
      },
    };
  }

  return {
    title: {
      default: 'B2B Partner Portal | EduExpress International',
      template: '%s | EduExpress B2B Portal',
    },
    description:
      'Authorized B2B recruitment partner workspace — student files, program matcher, ClearCost bills, online MOU signing, and live visa tracking.',
    robots: {
      index: false,
      follow: false,
      nocache: true,
      googleBot: { index: false, follow: false },
    },
  };
}

export default function PortalRootLayout({ children }: { children: React.ReactNode }) {
  return <div className="b2b-portal-scope min-h-screen bg-[#f5f7fb] text-[#14212e]">{children}</div>;
}
