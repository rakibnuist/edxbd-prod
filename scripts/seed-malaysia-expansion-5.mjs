#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const VERIFIED_AT = new Date('2026-11-27T00:00:00Z');
const EXPIRES_AT = new Date('2027-11-27T00:00:00Z');

async function main() {
  const jsonPath = path.join(process.cwd(), 'data', 'malaysia-expansion-5.json');
  if (!fs.existsSync(jsonPath)) {
    console.error('Missing data/malaysia-expansion-5.json');
    return;
  }

  const universities = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  console.log(`=== SEEDING ${universities.length} MALAYSIA EXPANSION UNIVERSITIES ===`);

  for (const u of universities) {
    const existing = await prisma.university.findUnique({ where: { slug: u.slug } });
    if (existing) {
      console.log(`Skipping existing university: ${u.slug}`);
      continue;
    }

    const majors = Array.isArray(u.majors) ? u.majors.join(', ') : (u.majors || '');
    const tuitionDetails = typeof u.tuitionDetails === 'string' ? u.tuitionDetails : JSON.stringify(u.tuitionDetails || []);
    const documents = typeof u.documents === 'string' ? u.documents : JSON.stringify(u.documents || []);
    const notes = typeof u.notes === 'string' ? u.notes : JSON.stringify(u.notes || []);
    const badges = typeof u.badges === 'string' ? u.badges : JSON.stringify(u.badges || []);
    const aliases = typeof u.aliases === 'string' ? u.aliases : JSON.stringify(u.aliases || []);
    const sourceUrls = typeof u.sourceUrls === 'string' ? u.sourceUrls : JSON.stringify(u.sourceUrls || [u.officialUrl]);

    await prisma.university.create({
      data: {
        slug: u.slug,
        name: u.name,
        location: u.location,
        country: u.country,
        city: u.city,
        province: u.province || u.city,
        intake: u.intake,
        degree: u.degree,
        taught: u.taught,
        rankingCountry: u.rankingCountry || null,
        rankingWorld: u.rankingWorld || null,
        rankingNational: u.rankingNational || null,
        majors,
        tuition: u.tuition,
        tuitionDetails,
        documents,
        deadlineApplication: u.deadlines?.application || 'Rolling admission',
        deadlineStartDate: u.deadlines?.startDate || 'September',
        notes,
        badges,
        logo: u.logo || null,
        isActive: true,
        officialUrl: u.officialUrl,
        aliases,
        legacySlugs: '[]',
        relationshipType: 'public_direct_application',
        relationshipEvidenceUrl: u.officialUrl,
        recognitionAuthority: 'Malaysian Qualifications Agency (MQA) & MoHE Malaysia',
        recognitionSourceUrl: 'https://www2.mqa.gov.my/mqr/',
        sourceUrls,
        lastVerifiedAt: VERIFIED_AT,
        verificationExpiresAt: EXPIRES_AT,
        verificationStatus: 'verified',
        programs: {
          create: (u.programs || []).map((p) => ({
            level: p.level,
            name: p.name,
            subject: p.subject || 'Higher Education',
            languages: typeof p.languages === 'string' ? p.languages : (p.languages || ['English']).join(', '),
            duration: p.duration || '3-4 years',
            intakes: typeof p.intakes === 'string' ? p.intakes : (p.intakes || ['September']).join(', '),
            tuition: p.tuition || u.tuition,
            tuitionAfterScholarship: p.tuitionAfterScholarship || null,
            eligibility: JSON.stringify(p.eligibility || u.documents || []),
            sourceUrl: p.sourceUrl || u.officialUrl,
            status: 'active',
          })),
        },
        fees: {
          create: (u.fees || []).map((f) => ({
            item: f.item,
            cost: f.cost,
            recipient: f.recipient || u.name,
            refundable: f.refundable || 'Non-refundable',
            validFor: '2026/2027 Academic Year',
            sourceUrl: f.sourceUrl || u.officialUrl,
          })),
        },
        scholarships: {
          create: (u.scholarships || []).map((s) => ({
            title: s.title,
            type: s.type || 'Institutional Waiver',
            amount: s.amount || 'Tuition Reduction',
            coverage: s.coverage || s.amount,
            condition: s.condition || 'Academic merit',
            renewal: s.renewal || 'Annual review',
            deadline: s.deadline || 'Course admission deadline',
            eligiblePrograms: JSON.stringify(s.eligiblePrograms || ['Bachelor']),
            details: JSON.stringify(s.details || [s.condition]),
            sourceUrl: s.sourceUrl || u.officialUrl,
            status: 'active',
          })),
        },
      },
    });
    console.log(`✓ Seeded ${u.slug} (${u.name})`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
