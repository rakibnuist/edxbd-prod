import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/b2b-portal/prisma';
import { getSessionUser } from '@/lib/b2b-portal/auth';
import { localToUsd } from '@/lib/b2b-portal/currency';

/**
 * Portal AI Copilot:
 * - mode="search": parses natural-language counselor queries ("English CS Bachelor under $3000 with MOI")
 *   into real verified Prisma catalog matches (zero hallucinated universities/fees!).
 * - mode="interview": generates tailored China university / X1 visa mock interview questions.
 */
export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json();
  const mode = body.mode === 'interview' ? 'interview' : 'search';

  if (mode === 'interview') {
    const level = String(body.level || 'Bachelor');
    const major = String(body.major || 'Computer Science');
    const university = String(body.university || 'a Chinese public university');
    const funding = String(body.funding || 'Scholarship / Self-Funded');

    const questions = [
      {
        stage: 'Academic Motivation',
        question: `Why did you choose ${major} (${level}) in China specifically at ${university}, rather than studying in your home country?`,
        tip: 'Connect the university’s specific curriculum, laboratory infrastructure, and China’s industry ecosystem to a concrete 5-year career plan.',
      },
      {
        stage: 'Academic Preparedness',
        question: `Walk us through your strongest subjects from your previous qualification and how they prepare you for ${major}.`,
        tip: 'Reference exact transcript grades, projects, or math/science foundations; avoid generic praise.',
      },
      {
        stage: 'Financial & Scholarship Clarity',
        question: `How will your tuition, dormitory, and living expenses in China be funded under your ${funding} track?`,
        tip: 'State exact CNY/USD annual figures from your written EduExpress cost schedule and identify your sponsor clearly.',
      },
      {
        stage: 'Compliance & Study Plan',
        question: `Do you understand China’s X1 student visa rules, 30-day Residence Permit registration, and attendance requirements?`,
        tip: 'Confirm full-time academic focus, adherence to Chinese campus regulations, and clear post-graduation goals.',
      },
      {
        stage: level === 'Master' || level === 'PhD' ? 'Research Direction' : 'CSCA / Subject Readiness',
        question:
          level === 'Master' || level === 'PhD'
            ? `Summarize your proposed research topic, methodology, and why it aligns with faculty research at ${university}.`
            : `What quantitative or foundational concepts in ${major} are you currently reviewing (including CSCA preparation if required)?`,
        tip: 'Keep the answer structured in 60–90 seconds: background → core objective → expected outcome.',
      },
    ];

    return NextResponse.json({ ok: true, mode: 'interview', questions });
  }

  // Natural-language catalog query -> structured Prisma search over real verified DB records
  const prompt = String(body.prompt || '').trim();
  if (!prompt) {
    return NextResponse.json({ error: 'Enter a query for the Portal Copilot.' }, { status: 400 });
  }

  const lower = prompt.toLowerCase();
  let level: string | undefined;
  if (lower.includes('mbbs') || lower.includes('medicine')) level = 'MBBS';
  else if (lower.includes('phd') || lower.includes('doctor')) level = 'PhD';
  else if (lower.includes('master') || lower.includes('msc') || lower.includes('mba')) level = 'Master';
  else if (lower.includes('language') || lower.includes('chinese course')) level = 'Language';
  else if (lower.includes('foundation')) level = 'Foundation';
  else if (lower.includes('bachelor') || lower.includes('undergrad') || lower.includes('bsc')) level = 'Bachelor';

  const wantEnglish = lower.includes('english') || !lower.includes('chinese-taught');
  const wantMoi = lower.includes('moi') || lower.includes('without ielts');
  const wantCsc = lower.includes('csc');
  const wantCommission = lower.includes('commission') || lower.includes('self-funded');
  const wantMarch = lower.includes('march') || lower.includes('spring');

  const budgetMatch = lower.match(/(?:under|below|max|<)\s*\$?\s*(\d{3,5})/);
  const maxUsd = budgetMatch ? Number(budgetMatch[1]) : null;
  const maxCny = maxUsd ? Math.round(maxUsd * 7.25) : null;

  const subjectKeywords = [
    'computer',
    'software',
    'artificial intelligence',
    'ai',
    'engineering',
    'civil',
    'mechanical',
    'petroleum',
    'business',
    'economics',
    'finance',
    'medicine',
    'mbbs',
    'pharmacy',
    'architecture',
    'aviation',
    'data',
  ].filter((k) => lower.includes(k));

  const programs = await prisma.program.findMany({
    where: {
      isActive: true,
      ...(level ? { level } : {}),
      ...(wantEnglish ? { languagesJson: { contains: 'English' } } : {}),
      ...(wantMoi ? { moiAccepted: true } : {}),
      ...(wantCommission ? { commercialModel: 'COMMISSIONABLE' } : {}),
      ...(wantMarch ? { intakesJson: { contains: 'March' } } : {}),
      ...(maxCny ? { tuitionMinLocal: { lte: maxCny } } : {}),
      university: {
        isActive: true,
        ...(wantCsc ? { isCscDesignated: true } : {}),
      },
      ...(subjectKeywords.length > 0
        ? { OR: subjectKeywords.map((kw) => ({ name: { contains: kw } })) }
        : {}),
    },
    orderBy: [{ university: { isFeatured: 'desc' } }, { tuitionMinLocal: 'asc' }],
    take: 8,
    include: {
      university: { select: { id: true, name: true, city: true, slug: true, isCscDesignated: true } },
    },
  });

  const filtersDetected = [
    level ? `Level: ${level}` : null,
    wantEnglish ? 'English-taught' : null,
    wantMoi ? 'MOI accepted' : null,
    wantCsc ? 'CSC-designated' : null,
    wantCommission ? 'Commission-eligible' : null,
    wantMarch ? 'March intake' : null,
    maxUsd ? `Max ~$${maxUsd} USD/yr` : null,
    subjectKeywords.length > 0 ? `Keywords: ${subjectKeywords.join(', ')}` : null,
  ].filter(Boolean);

  return NextResponse.json({
    ok: true,
    mode: 'search',
    summary:
      programs.length > 0
        ? `Found ${programs.length} verified China programs matching (${filtersDetected.join(' · ') || prompt}). All fees below are directly from our verified CNY/USD registry.`
        : `No exact verified China matches for (${filtersDetected.join(' · ') || prompt}). Try broadening the budget or submit an Enquiry ("Request Program Options") for a manual shortlist.`,
    filtersDetected,
    matches: programs.map((p) => ({
      id: p.id,
      name: p.name,
      level: p.level,
      universityId: p.university.id,
      universityName: p.university.name,
      city: p.university.city,
      tuitionLocal: p.tuitionMinLocal ? `CNY ${p.tuitionMinLocal.toLocaleString()}/yr` : p.tuitionText,
      tuitionUsd: p.tuitionMinLocal ? `~$${localToUsd(p.tuitionMinLocal, 7.25).toLocaleString()} USD/yr` : 'On request',
      commercialModel: p.commercialModel,
      b2bServiceFeeUsd: p.b2bServiceFeeUsd,
      b2bCommissionValue: p.b2bCommissionValue,
    })),
  });
}
