import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: {
    default: 'B2B Partner Portal | EduExpress International',
    template: '%s | EduExpress B2B Portal',
  },
  description:
    'Authorized B2B recruitment partner workspace for EduExpress International — student files, ClearCost bills, online MOU signing, and live visa tracking.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default function PortalRootLayout({ children }: { children: React.ReactNode }) {
  return <div className="b2b-portal-scope min-h-screen bg-[#f5f8fb] text-[#14212e]">{children}</div>;
}
