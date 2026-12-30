import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/b2b-portal/prisma';
import { AgencySelfRegisterForm } from '@/components/portal/AgencySelfRegisterForm';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Student Registration via Authorized Partner',
  description: 'Submit your academic profile directly to your authorized EduExpress International recruitment partner.',
  robots: { index: false, follow: false },
};

export default async function AgencySelfRegisterPage({
  params,
}: {
  params: Promise<{ agencyCode: string }>;
}) {
  const { agencyCode } = await params;
  const agency = await prisma.agency.findFirst({
    where: { code: agencyCode.toUpperCase(), status: 'ACTIVE' },
  });
  if (!agency) notFound();

  return (
    <section className="b2b-portal-scope min-h-[75vh] bg-[#f8fafc] pb-20 pt-[108px] lg:pt-[144px]">
      <div className="mx-auto max-w-2xl space-y-6 px-5">
        <div className="text-center">
          <span className="inline-flex items-center rounded-full border border-petrol-600/20 bg-white px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-petrol-800 shadow-2xs">
            Authorized Partner Student Registration · {agency.code}
          </span>
          <h1 className="mt-3 font-display text-3xl font-black text-petrol-900">
            Register Your Profile with {agency.name}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Submit your academic details once so your counselor can match you to verified universities via EduExpress International.
          </p>
        </div>
        <AgencySelfRegisterForm agencyCode={agency.code} agencyName={agency.name} />
      </div>
    </section>
  );
}
