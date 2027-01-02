import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/b2b-portal/prisma';
import { resolvePortalBrand } from '@/lib/b2b-portal/branding';
import { AgencySelfRegisterForm } from '@/components/portal/AgencySelfRegisterForm';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ agencyCode: string }>;
}): Promise<Metadata> {
  const { agencyCode } = await params;
  const agency = await prisma.agency.findFirst({
    where: { code: agencyCode.toUpperCase(), status: 'ACTIVE' },
  });
  if (!agency) {
    return {
      title: 'Student Registration',
      robots: { index: false, follow: false },
    };
  }
  const brand = resolvePortalBrand({
    branding: {
      whiteLabelEnabled: agency.whiteLabelEnabled,
      logoUrl: agency.brandLogoUrl,
      displayName: agency.brandDisplayName,
      tagline: agency.brandTagline,
      primaryColor: agency.brandPrimaryColor,
      supportEmail: agency.brandSupportEmail,
      supportPhone: agency.brandSupportPhone,
      footerText: agency.brandFooterText,
    },
    agencyName: agency.name,
  });

  const displayTitle = brand.isWhiteLabel ? brand.brandName : agency.name;
  return {
    title: `Student Registration | ${displayTitle}`,
    description: `Submit your academic profile directly to ${displayTitle} for university admissions assessment.`,
    robots: { index: false, follow: false },
  };
}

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

  const brand = resolvePortalBrand({
    branding: {
      whiteLabelEnabled: agency.whiteLabelEnabled,
      logoUrl: agency.brandLogoUrl,
      displayName: agency.brandDisplayName,
      tagline: agency.brandTagline,
      primaryColor: agency.brandPrimaryColor,
      supportEmail: agency.brandSupportEmail,
      supportPhone: agency.brandSupportPhone,
      footerText: agency.brandFooterText,
    },
    agencyName: agency.name,
  });

  const displayAgencyName = brand.isWhiteLabel ? brand.brandName : agency.name;
  const scopeStyle = {
    '--ap-brand': brand.primaryColor,
    '--ap-brand-dark': brand.primaryDarkColor,
    '--ap-brand-rgb': brand.primaryRgb,
    '--ap-tint': brand.primaryTintColor,
  } as React.CSSProperties;

  return (
    <section
      style={scopeStyle}
      className="b2b-portal-scope min-h-screen bg-[#f5f7fb] pb-16 pt-12 sm:pt-16"
    >
      <div className="mx-auto max-w-2xl space-y-6 px-5">
        <div className="text-center">
          {brand.isWhiteLabel && brand.logoUrl ? (
            <div className="mx-auto mb-4 inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 py-3 shadow-xs">
              <img
                src={brand.logoUrl}
                alt={displayAgencyName}
                className="max-h-14 w-auto max-w-[220px] object-contain"
              />
            </div>
          ) : (
            <span
              style={{ borderColor: brand.primaryColor, color: brand.primaryColor }}
              className="inline-flex items-center rounded-full border bg-white px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider shadow-2xs"
            >
              Student Admissions Intake · {agency.code}
            </span>
          )}

          <h1 className="mt-3 font-display text-2xl font-black text-slate-900 sm:text-3xl">
            Register Your Profile with {displayAgencyName}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {brand.isWhiteLabel
              ? `Submit your academic details once so your ${displayAgencyName} counselor can match you to verified international universities.`
              : 'Submit your academic details once so your counselor can match you to verified universities via EduExpress International.'}
          </p>
        </div>

        <AgencySelfRegisterForm
          agencyCode={agency.code}
          agencyName={displayAgencyName}
          isWhiteLabel={brand.isWhiteLabel}
          supportEmail={brand.supportEmail}
          supportPhone={brand.supportPhone}
        />

        <footer className="pt-2 text-center text-xs text-slate-400">
          {brand.footerText}
        </footer>
      </div>
    </section>
  );
}
