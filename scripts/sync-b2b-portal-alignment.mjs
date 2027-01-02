import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { PrismaClient as B2BPrismaClient } from '@eduexpress/b2b-prisma';

function resolveSqliteUrl(envVal, fallbackPath) {
  const configured = envVal?.trim();
  if (configured) {
    if (configured.startsWith('file:./') || configured.startsWith('file:../')) {
      return `file:${path.resolve(process.cwd(), 'prisma', configured.slice('file:'.length))}`;
    }
    return configured;
  }
  return `file:${fallbackPath}`;
}

function resolveDefaultB2BPath() {
  const dataPath = path.resolve(process.cwd(), 'prisma', 'data', 'b2b-portal.db');
  if (fs.existsSync(dataPath)) return dataPath;
  return path.resolve(process.cwd(), 'prisma', 'b2b-portal.db');
}

function resolveDefaultMainPath() {
  const prodPath = path.resolve(process.cwd(), 'prisma', 'data', 'prod.db');
  if (fs.existsSync(prodPath)) return prodPath;
  return path.resolve(process.cwd(), 'prisma', 'data', 'edxbd.db');
}

function normalizeEmail(raw) {
  return String(raw || '').trim().toLowerCase();
}

function parseCountries(raw) {
  if (!raw) return ['China'];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const cleaned = parsed.map((v) => String(v).trim()).filter(Boolean);
      if (cleaned.length > 0) return cleaned;
    }
  } catch {
    const split = String(raw).split(',').map((s) => s.trim()).filter(Boolean);
    if (split.length > 0) return split;
  }
  return ['China'];
}

function mapCrmStatusToPortalAppStatus(status) {
  const s = String(status || 'pending').trim().toLowerCase();
  if (s === 'approved' || s === 'active') return 'APPROVED';
  if (s === 'rejected') return 'REJECTED';
  return 'PENDING';
}

function mapCrmStatusToAgencyStatus(status) {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'approved' || s === 'active') return 'ACTIVE';
  if (s === 'suspended' || s === 'on_hold' || s === 'rejected') return 'SUSPENDED';
  return null;
}

function isDemoAgency(ag) {
  const code = String(ag.code || '').toUpperCase();
  const email = normalizeEmail(ag.contactEmail);
  const name = String(ag.name || '').toLowerCase();
  return code === 'EE-INT-DEMO' || code.endsWith('-DEMO') || email === 'partner@demoagency.eu' || name.includes('(demo partner)');
}

async function main() {
  const mainUrl = resolveSqliteUrl(process.env.DATABASE_URL, resolveDefaultMainPath());
  const b2bUrl = resolveSqliteUrl(process.env.B2B_DATABASE_URL, resolveDefaultB2BPath());

  console.log('--- B2B AGENT LIST <-> B2B PORTAL ALIGNMENT SYNC ---');
  console.log('Main CRM DB :', mainUrl);
  console.log('B2B Portal DB:', b2bUrl);

  const mainPrisma = new PrismaClient({ datasources: { db: { url: mainUrl } } });
  const b2bPrisma = new B2BPrismaClient({ datasources: { db: { url: b2bUrl } } });

  try {
    const [crmPartnerships, existingPortalApps, existingAgencies, existingUsers, existingAgreements] =
      await Promise.all([
        mainPrisma.partnership.findMany({ orderBy: { createdAt: 'asc' } }),
        b2bPrisma.partnerApplication.findMany({ orderBy: { createdAt: 'asc' } }),
        b2bPrisma.agency.findMany({ orderBy: { createdAt: 'asc' } }),
        b2bPrisma.user.findMany({ select: { id: true, email: true, agencyId: true, isActive: true } }),
        b2bPrisma.partnerAgreement.findMany({ select: { id: true, agreementNo: true, agencyId: true, status: true } }),
      ]);

    const portalAppByEmail = new Map(existingPortalApps.map((p) => [normalizeEmail(p.email), p]));
    const agencyByEmail = new Map(existingAgencies.map((a) => [normalizeEmail(a.contactEmail), a]));
    const userByEmail = new Map(existingUsers.map((u) => [normalizeEmail(u.email), u]));
    const usedAgencyCodes = new Set(existingAgencies.map((a) => a.code.toUpperCase()));
    const usedAgrNos = new Set(existingAgreements.map((a) => a.agreementNo.toUpperCase()));
    const agencyIdHeldByApp = new Set(existingPortalApps.map((p) => p.agencyId).filter(Boolean));

    const ISO_MAP = {
      bangladesh: 'BD', china: 'CN', malaysia: 'MY', pakistan: 'PK', india: 'IN', imdia: 'IN',
      thailand: 'TH', turkey: 'TR', turkiye: 'TR', 'türkiye': 'TR', nigeria: 'NG', kazakhstan: 'KZ',
      'united kingdom': 'UK', uk: 'UK', germany: 'DE', nepal: 'NP', indonesia: 'ID', vietnam: 'VN',
      'south korea': 'KR', hungary: 'HU', finland: 'FI', cyprus: 'CY', georgia: 'GE', greece: 'GR',
      croatia: 'HR', malta: 'MT',
    };
    const nextAgencyCode = (country) => {
      const key = String(country || '').trim().toLowerCase();
      const prefix = ISO_MAP[key] || String(country || 'BD').replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase() || 'BD';
      let seq = usedAgencyCodes.size + 101;
      while (usedAgencyCodes.has(`EE-${prefix}-${String(seq).padStart(3, '0')}`)) seq += 1;
      const code = `EE-${prefix}-${String(seq).padStart(3, '0')}`;
      usedAgencyCodes.add(code);
      return code;
    };

    const nextAgreementNo = () => {
      let seq = usedAgrNos.size + 101;
      while (usedAgrNos.has(`AGR-2027-${String(seq).padStart(4, '0')}`)) seq += 1;
      const no = `AGR-2027-${String(seq).padStart(4, '0')}`;
      usedAgrNos.add(no);
      return no;
    };

    let mirroredApps = 0;
    let updatedApps = 0;
    let provisionedAgencies = 0;
    let updatedAgencies = 0;
    let issuedAgreements = 0;
    let mirroredAgenciesToCrm = 0;

    for (const crm of crmPartnerships) {
      const email = normalizeEmail(crm.email);
      if (!email) continue;

      const companyName = String(crm.companyName || crm.contactPerson || 'Unnamed Partner').trim();
      const contactName = String(crm.contactPerson || companyName).trim();
      const city = String(crm.city || 'N/A').trim() || 'N/A';
      const country = String(crm.country || 'Bangladesh').trim() || 'Bangladesh';
      const address = String(crm.address || `${city}, ${country}`).trim();
      const destinations = parseCountries(crm.targetCountries);
      const portalStatus = mapCrmStatusToPortalAppStatus(crm.status);
      const targetAgencyStatus = mapCrmStatusToAgencyStatus(crm.status);

      let agency = agencyByEmail.get(email) || null;
      const existingUser = userByEmail.get(email) || null;

      // 1. Provision Agency + Login + SENT MOU for any approved/active CRM partner missing a portal agency
      if (portalStatus === 'APPROVED' && !agency) {
        const code = nextAgencyCode(country);
        if (!existingUser) {
          const tempPassword = `EE-${crypto.randomBytes(4).toString('hex')}!`;
          const passwordHash = await bcrypt.hash(tempPassword, 12);
          agency = await b2bPrisma.agency.create({
            data: {
              code,
              name: companyName,
              ownerName: contactName,
              country,
              city,
              address,
              website: crm.website || null,
              registrationNumber: crm.businessRegistrationNumber || null,
              contactEmail: email,
              contactPhone: crm.phone || '',
              whatsapp: crm.phone || '',
              tier: 'STANDARD',
              status: 'ACTIVE',
              notes: crm.reviewNotes || 'Aligned automatically from approved CRM Partnership.',
              createdAt: crm.createdAt,
              users: {
                create: {
                  email,
                  passwordHash,
                  fullName: contactName,
                  role: 'AGENCY_ADMIN',
                  phone: crm.phone || '',
                  isActive: true,
                },
              },
            },
          });
          userByEmail.set(email, { id: 'created', email, agencyId: agency.id, isActive: true });
        } else {
          agency = await b2bPrisma.agency.create({
            data: {
              code,
              name: companyName,
              ownerName: contactName,
              country,
              city,
              address,
              website: crm.website || null,
              registrationNumber: crm.businessRegistrationNumber || null,
              contactEmail: email,
              contactPhone: crm.phone || '',
              whatsapp: crm.phone || '',
              tier: 'STANDARD',
              status: 'ACTIVE',
              notes: crm.reviewNotes || 'Aligned automatically from approved CRM Partnership.',
              createdAt: crm.createdAt,
            },
          });
          await b2bPrisma.user.update({
            where: { id: existingUser.id },
            data: { agencyId: agency.id, isActive: true },
          });
        }
        agencyByEmail.set(email, agency);
        provisionedAgencies += 1;
        console.log(`  [+] Provisioned Portal Agency ${agency.code} for approved CRM partner: ${companyName} (${email})`);

        const hasAgreement = existingAgreements.some((a) => a.agencyId === agency.id);
        if (!hasAgreement) {
          const agreementNo = nextAgreementNo();
          await b2bPrisma.partnerAgreement.create({
            data: {
              agreementNo,
              agencyId: agency.id,
              version: '2027.1',
              legalName: companyName,
              ownerName: contactName,
              contactName,
              address: address.includes(country) ? address : `${address}, ${city}, ${country}`,
              recruitmentCountries: destinations.join(', '),
              territorialScope: 'Non-Exclusive Academic Recruitment',
              tradeLicenseNumber: crm.businessRegistrationNumber || null,
              bankSnapshot: 'To be completed by partner during online e-signing',
              serviceTrack: crm.partnershipType || 'Multi-Destination B2B Desk',
              reviewNote:
                'Aligned & issued from approved EduExpress Partner record. Log in to eduexpressint.com/portal/agreement to confirm details and e-sign online.',
              status: 'SENT',
            },
          });
          issuedAgreements += 1;
          console.log(`      -> Dispatched Portal MOU ${agreementNo} (use Reset PW in /admin/partnerships to share fresh login credentials)`);
        }
      } else if (agency && targetAgencyStatus && agency.status !== targetAgencyStatus) {
        await b2bPrisma.agency.update({
          where: { id: agency.id },
          data: { status: targetAgencyStatus },
        });
        updatedAgencies += 1;
        console.log(`  [~] Updated Agency ${agency.code} status -> ${targetAgencyStatus}`);
      }

      // 2. Upsert PartnerApplication mirror in b2b-portal.db
      const existingApp = portalAppByEmail.get(email) || null;
      const canAttachAgency = agency && !agencyIdHeldByApp.has(agency.id);

      if (existingApp) {
        const needsUpdate =
          existingApp.status !== portalStatus ||
          (agency && !existingApp.agencyId && canAttachAgency);
        if (needsUpdate) {
          await b2bPrisma.partnerApplication.update({
            where: { id: existingApp.id },
            data: {
              companyName,
              contactName,
              phone: crm.phone || existingApp.phone,
              country,
              city,
              targetDestinationsJson: JSON.stringify(destinations),
              status: portalStatus,
              ...(portalStatus !== 'PENDING' && !existingApp.reviewedAt ? { reviewedAt: crm.updatedAt } : {}),
              ...(agency && !existingApp.agencyId && canAttachAgency ? { agencyId: agency.id } : {}),
            },
          });
          if (agency && canAttachAgency) agencyIdHeldByApp.add(agency.id);
          updatedApps += 1;
        }
      } else {
        await b2bPrisma.partnerApplication.create({
          data: {
            companyName,
            contactName,
            email,
            phone: crm.phone || '',
            whatsapp: crm.phone || '',
            website: crm.website || null,
            country,
            city,
            businessType: crm.partnershipType || 'company',
            registrationNumber: crm.businessRegistrationNumber || null,
            annualStudentVolume: crm.monthlyTarget ? `${crm.monthlyTarget * 12} students/year (~${crm.monthlyTarget}/mo)` : null,
            targetDestinationsJson: JSON.stringify(destinations),
            studentNationalities: country,
            message: crm.motivation || null,
            status: portalStatus,
            reviewNotes: crm.reviewNotes || null,
            reviewedAt: portalStatus !== 'PENDING' ? crm.updatedAt : null,
            createdAt: crm.createdAt,
            ...(canAttachAgency ? { agencyId: agency.id } : {}),
          },
        });
        if (canAttachAgency) agencyIdHeldByApp.add(agency.id);
        mirroredApps += 1;
      }
    }

    // 3. Mirror any real (non-demo) Portal Agencies missing a CRM Partnership back into main DB
    const crmByEmail = new Map(crmPartnerships.map((p) => [normalizeEmail(p.email), p]));
    for (const ag of existingAgencies) {
      if (isDemoAgency(ag)) continue;
      const email = normalizeEmail(ag.contactEmail);
      if (!email || crmByEmail.has(email)) continue;

      await mainPrisma.partnership.create({
        data: {
          companyName: ag.name,
          businessType: 'consultancy',
          businessRegistrationNumber: ag.registrationNumber || null,
          website: ag.website || null,
          yearsInBusiness: 1,
          contactPerson: ag.ownerName || ag.name,
          email,
          phone: ag.contactPhone || '0000000000',
          address: ag.address || `${ag.city}, ${ag.country}`,
          city: ag.city,
          state: ag.country,
          country: ag.country,
          postalCode: '00000',
          partnershipType: 'b2b_multi_destination',
          targetCountries: JSON.stringify(['China', 'Malaysia']),
          currentClients: 0,
          monthlyTarget: 5,
          experience: `Mirrored from B2B Portal Agency ${ag.code}`,
          investmentCapacity: 'custom-mou',
          expectedCommission: 'Custom MOU / Written Schedule',
          marketingChannels: JSON.stringify(['B2B Partner Portal']),
          socialMediaPresence: JSON.stringify({}),
          localNetwork: `${ag.city}, ${ag.country}`,
          referralSources: JSON.stringify(['b2b_portal']),
          documents: JSON.stringify({}),
          motivation: ag.notes || `Registered B2B Portal Agency (${ag.code}).`,
          expectations: 'Active B2B Portal cooperation.',
          status: ag.status === 'SUSPENDED' ? 'suspended' : 'active',
          priority: 'medium',
          reviewNotes: `Mirrored from B2B Portal (${ag.code})`,
          source: 'b2b_portal_sync',
          createdAt: ag.createdAt,
        },
      });
      mirroredAgenciesToCrm += 1;
      console.log(`  [+] Mirrored Portal Agency ${ag.code} (${ag.name}) into CRM Partnerships`);
    }

    console.log('--- ALIGNMENT SUMMARY ---');
    console.log(`  CRM Partnerships scanned   : ${crmPartnerships.length}`);
    console.log(`  Mirrored to Portal Apps    : ${mirroredApps}`);
    console.log(`  Updated Portal Apps        : ${updatedApps}`);
    console.log(`  Provisioned Portal Agencies: ${provisionedAgencies}`);
    console.log(`  Dispatched Portal MOUs     : ${issuedAgreements}`);
    console.log(`  Synced Agency Statuses     : ${updatedAgencies}`);
    console.log(`  Mirrored Agencies -> CRM   : ${mirroredAgenciesToCrm}`);
  } finally {
    await mainPrisma.$disconnect();
    await b2bPrisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('B2B alignment sync failed:', err);
  process.exit(1);
});
