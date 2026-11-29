import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: {
    default: 'Application Tracking Portal',
    template: '%s | Application Tracking Portal',
  },
  description: 'Real-time student application, admission, and visa tracking portal.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
    noarchive: true,
  },
};

export default function TrackLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-slate-50 antialiased text-slate-900">{children}</div>;
}
