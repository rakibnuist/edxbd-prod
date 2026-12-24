import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function upsertProgram(universityId, prog) {
  const existing = await prisma.program.findFirst({
    where: { universityId, name: prog.name, level: prog.level },
  });
  if (existing) {
    await prisma.program.update({ where: { id: existing.id }, data: prog });
  } else {
    await prisma.program.create({ data: { ...prog, universityId } });
  }
}

async function upsertScholarship(universityId, sch) {
  const data = { ...sch, details: sch.details ?? JSON.stringify({}) };
  const existing = await prisma.scholarship.findFirst({
    where: { universityId, title: data.title },
  });
  if (existing) {
    await prisma.scholarship.update({ where: { id: existing.id }, data });
  } else {
    await prisma.scholarship.create({ data: { ...data, universityId } });
  }
}

async function upsertFee(universityId, fee) {
  const existing = await prisma.fee.findFirst({
    where: { universityId, item: fee.item },
  });
  if (existing) {
    await prisma.fee.update({ where: { id: existing.id }, data: fee });
  } else {
    await prisma.fee.create({ data: { ...fee, universityId } });
  }
}

async function syncBatch8() {
  console.log('--- SYNCING WECHAT BATCH 8 UNIVERSITIES, PROGRAMS, SCHOLARSHIPS & FEES ---');

  // 1. Guangxi Normal University (GXNU)
  const gxnu = await prisma.university.findUnique({ where: { slug: 'guangxi-normal-university' } });
  if (gxnu) {
    await prisma.university.update({
      where: { id: gxnu.id },
      data: {
        chineseName: '广西师范大学',
        cscAgencyNumber: '10602',
        isCscDesignated: true,
        city: 'Guilin',
        province: 'Guangxi',
        location: 'Guilin, Guangxi, China',
        logo: '/images/universities/logos/guangxi-normal-university.webp',
      },
    });

    const gxnuSource = 'https://mp.weixin.qq.com/s/eQ1fiU3-sUuUCoFVGIwTzA';
    for (const prog of [
      {
        name: 'Artificial Intelligence (BEng - English)',
        level: 'Bachelor',
        languages: 'English',
        duration: '4 years',
        intakes: 'September',
        subject: 'Computer Science & AI',
        tuition: 'Waived under Guangxi Government ASEAN Scholarship',
        applicationDeadline: '2027-05-31',
        eligibility: JSON.stringify({
          nationality: 'ASEAN citizens only for ASEAN scholarship track',
          csca: 'Mandatory CSCA (Professional Chinese & Mathematics)',
        }),
        sourceUrl: gxnuSource,
      },
      {
        name: 'Artificial Intelligence (MSc - English)',
        level: 'Master',
        languages: 'English',
        duration: '3 years',
        intakes: 'September',
        subject: 'Computer Science & AI',
        tuition: 'Waived under Guangxi Government ASEAN Scholarship',
        applicationDeadline: '2027-05-31',
        eligibility: JSON.stringify({
          nationality: 'ASEAN citizens only for ASEAN scholarship track',
          academic: 'Bachelor degree + 2 professor recommendation letters + 1,000-word study plan',
        }),
        sourceUrl: gxnuSource,
      },
      {
        name: 'Physics (MSc - English)',
        level: 'Master',
        languages: 'English',
        duration: '3 years',
        intakes: 'September',
        subject: 'Physics',
        tuition: 'Waived under Guangxi Government ASEAN Scholarship',
        applicationDeadline: '2027-05-31',
        eligibility: JSON.stringify({
          nationality: 'ASEAN citizens only for ASEAN scholarship track',
        }),
        sourceUrl: gxnuSource,
      },
      {
        name: 'Chemistry (PhD - English)',
        level: 'PhD',
        languages: 'English',
        duration: '3 years',
        intakes: 'September',
        subject: 'Chemistry',
        tuition: 'Waived under Guangxi Government ASEAN Scholarship',
        applicationDeadline: '2027-05-31',
        eligibility: JSON.stringify({
          nationality: 'ASEAN citizens only for ASEAN scholarship track',
        }),
        sourceUrl: gxnuSource,
      },
      {
        name: 'Physics (PhD - English)',
        level: 'PhD',
        languages: 'English',
        duration: '3 years',
        intakes: 'September',
        subject: 'Physics',
        tuition: 'Waived under Guangxi Government ASEAN Scholarship',
        applicationDeadline: '2027-05-31',
        eligibility: JSON.stringify({
          nationality: 'ASEAN citizens only for ASEAN scholarship track',
        }),
        sourceUrl: gxnuSource,
      },
    ]) {
      await upsertProgram(gxnu.id, prog);
    }

    await upsertScholarship(gxnu.id, {
      title: 'Guangxi Government Full Scholarship for ASEAN Students (2027–2028)',
      type: 'Provincial Government Scholarship',
      coverage: 'Full scholarship covering eligible Bachelor, Master, and Doctoral tracks (excluding foreign language & literature majors like English, Japanese, Korean)',
      amount: 'Full Scholarship',
      condition: 'Strictly ASEAN citizens (Vietnam, Laos, Myanmar, Cambodia & other ASEAN countries). HSK 4 (UG) / HSK 5 (PG) for Chinese-taught; 1-year remedial Chinese option available. UG requires CSCA.',
      deadline: '31 May 2027',
      eligiblePrograms: JSON.stringify(['Bachelor', 'Master', 'PhD']),
      sourceUrl: gxnuSource,
      details: JSON.stringify({
        portal: 'http://gxnu.liuguanbao.com/Account/Login',
        eligibleCountries: 'ASEAN member states only (Bangladesh not eligible)',
      }),
    });
    console.log('✓ Updated GXNU');
  }

  // 2. Shanghai University (SHU)
  const shu = await prisma.university.findUnique({ where: { slug: 'shanghai-university' } });
  if (shu) {
    await prisma.university.update({
      where: { id: shu.id },
      data: {
        chineseName: '上海大学',
        cscAgencyNumber: '10280',
        isCscDesignated: true,
        city: 'Shanghai',
        province: 'Shanghai',
        location: 'Shanghai, China',
        logo: '/images/universities/logos/shanghai-university.webp',
      },
    });

    const shuSource = 'https://mp.weixin.qq.com/s/6iXyPHeE2QKVvF_c3OD3SQ';
    for (const prog of [
      { name: 'Journalism and Communication (Master - Chinese)', level: 'Master', languages: 'Chinese', duration: '2 years', intakes: 'September', subject: 'Communication', tuition: 'Waived under CSC Silk Road Program', applicationDeadline: '2027-04-30', eligibility: JSON.stringify({ track: 'CSC Silk Road 2027 (Yanchang Campus)' }), sourceUrl: shuSource },
      { name: 'Journalism and Communication (Master - English)', level: 'Master', languages: 'English', duration: '2 years', intakes: 'September', subject: 'Communication', tuition: 'Waived under CSC Silk Road Program', applicationDeadline: '2027-04-30', eligibility: JSON.stringify({ track: 'CSC Silk Road 2027 (Yanchang Campus)' }), sourceUrl: shuSource },
      { name: 'Communication (PhD - Chinese)', level: 'PhD', languages: 'Chinese', duration: '3 years', intakes: 'September', subject: 'Communication', tuition: 'Waived under CSC Silk Road Program', applicationDeadline: '2027-04-30', eligibility: JSON.stringify({ track: 'CSC Silk Road 2027 (Yanchang Campus)' }), sourceUrl: shuSource },
      { name: 'Museum Studies (Master - Chinese)', level: 'Master', languages: 'Chinese', duration: '3 years', intakes: 'September', subject: 'Cultural Heritage', tuition: 'Waived under CSC Silk Road Program', applicationDeadline: '2027-04-30', eligibility: JSON.stringify({ track: 'CSC Silk Road 2027 (Baoshan Campus)' }), sourceUrl: shuSource },
      { name: 'Museum Studies (Master - English)', level: 'Master', languages: 'English', duration: '3 years', intakes: 'September', subject: 'Cultural Heritage', tuition: 'Waived under CSC Silk Road Program', applicationDeadline: '2027-04-30', eligibility: JSON.stringify({ track: 'CSC Silk Road 2027 (Baoshan Campus)' }), sourceUrl: shuSource },
      { name: 'Cultural Heritage (PhD - Chinese)', level: 'PhD', languages: 'Chinese', duration: '4 years', intakes: 'September', subject: 'Cultural Heritage', tuition: 'Waived under CSC Silk Road Program', applicationDeadline: '2027-04-30', eligibility: JSON.stringify({ track: 'CSC Silk Road 2027 (Baoshan Campus)' }), sourceUrl: shuSource },
      { name: 'Design (Master - Chinese)', level: 'Master', languages: 'Chinese', duration: '3 years', intakes: 'September', subject: 'Art & Design', tuition: 'Waived under CSC Silk Road Program', applicationDeadline: '2027-04-30', eligibility: JSON.stringify({ track: 'CSC Silk Road 2027 (Yanchang Campus)' }), sourceUrl: shuSource },
    ]) {
      await upsertProgram(shu.id, prog);
    }

    await upsertScholarship(shu.id, {
      title: 'CSC Silk Road Program – Belt and Road Cultural Heritage, Communication & Design (Type B)',
      type: 'Chinese Government Scholarship',
      coverage: 'Full tuition, accommodation, monthly living stipend, and comprehensive medical insurance',
      amount: 'Full CSC Scholarship',
      condition: 'Master <35, PhD <40. Strictly 10 nationalities: Vietnam, Indonesia, Russia, Thailand, Pakistan, Mongolia, Kazakhstan, Uzbekistan, Malaysia, Cambodia. Direct applicant submission required (no agencies).',
      deadline: '30 April 2027',
      eligiblePrograms: JSON.stringify(['Master', 'PhD']),
      sourceUrl: shuSource,
      details: JSON.stringify({
        agencyNumber: '10280',
        programCategory: 'Type B',
        portals: ['https://studyinchina.csc.edu.cn', 'https://apply.shu.edu.cn'],
        pdf: 'https://apply.shu.edu.cn/upload/shangda/4/1/f/CSC%20Scholarship-%20Silk%20Road%20Program%20(CSC%20Type%20B)%202027.pdf',
      }),
    });

    await upsertFee(shu.id, {
      item: 'Application Fee (SHU EasyApply 2027)',
      cost: '500 CNY',
      recipient: 'Shanghai University',
      refundable: 'Non-refundable',
      notes: '14 working days feedback, 7 working days interview notice, 20 working days tuition prepayment window',
      sourceUrl: 'https://mp.weixin.qq.com/s/0TMHzujiwSzkiQHPGe0bSA',
    });
    console.log('✓ Updated SHU');
  }

  // 3. South China Normal University (SCNU)
  const scnu = await prisma.university.findUnique({ where: { slug: 'south-china-normal-university' } });
  if (scnu) {
    await prisma.university.update({
      where: { id: scnu.id },
      data: {
        chineseName: '华南师范大学',
        cscAgencyNumber: '10574',
        isCscDesignated: true,
        city: 'Guangzhou',
        province: 'Guangdong',
        location: 'Guangzhou, Guangdong Province, China',
        logo: '/images/universities/logos/south-china-normal-university.webp',
      },
    });

    const scnuSource = 'https://mp.weixin.qq.com/s/0XVQG5AN0Xs4HVJ8PpbfyQ';
    await upsertProgram(scnu.id, {
      name: 'International Chinese Language Education (MA)',
      level: 'Master',
      languages: 'Chinese',
      duration: '2 years',
      intakes: 'September',
      subject: 'Chinese Language Education',
      tuition: '29,000 CNY / year',
      applicationDeadline: '2027-06-10',
      eligibility: JSON.stringify({
        age: '18–40 years',
        academic: 'Bachelor degree or above',
        language: 'HSK 5 ≥ 180',
        studyPlan: 'At least 800 Chinese characters',
      }),
      sourceUrl: scnuSource,
    });

    for (const sch of [
      {
        title: 'Chinese Government Scholarship (Type A) – SCNU MA ICLE',
        type: 'Chinese Government Scholarship',
        coverage: 'Full scholarship',
        amount: 'Full Funding',
        condition: 'Age ≤ 35, HSK 5 ≥ 180',
        deadline: 'Per home-country dispatch authority',
        eligiblePrograms: JSON.stringify(['Master']),
        sourceUrl: scnuSource,
      },
      {
        title: 'International Chinese Language Teachers Scholarship (CIS) – SCNU MA ICLE',
        type: 'CIS / Confucius Institute Scholarship',
        coverage: 'Full scholarship',
        amount: 'Full Funding',
        condition: 'Age ≤ 35, HSK 5 ≥ 210 & HSKK Intermediate ≥ 60',
        deadline: 'Per chinese.cn cycle',
        eligiblePrograms: JSON.stringify(['Master']),
        sourceUrl: scnuSource,
      },
      {
        title: 'Guangdong Province Outstanding International Student Scholarship (SCNU)',
        type: 'Provincial Government Scholarship',
        coverage: 'One-time grant of 20,000 CNY',
        amount: '20,000 CNY (one-time)',
        condition: 'Age ≤ 35, HSK 5 ≥ 210',
        deadline: '10 June 2027',
        eligiblePrograms: JSON.stringify(['Master']),
        sourceUrl: scnuSource,
      },
    ]) {
      await upsertScholarship(scnu.id, sch);
    }

    for (const fee of [
      { item: 'Application Fee (SCNU MA ICLE)', cost: '420 CNY', recipient: 'South China Normal University', refundable: 'Non-refundable', notes: 'Pay within 2 weeks of preliminary review email', sourceUrl: scnuSource },
      { item: 'Tuition (MA International Chinese Language Education)', cost: '29,000 CNY / year', recipient: 'South China Normal University', refundable: 'Per university policy', notes: '2-year Chinese-taught program', sourceUrl: scnuSource },
      { item: 'On-Campus Dorm (Double Room)', cost: '1,000 CNY / month / person', recipient: 'South China Normal University', refundable: 'Per housing policy', notes: 'School of International Culture campus', sourceUrl: scnuSource },
      { item: 'Medical Insurance (SCNU)', cost: '800 / 1,000 / 1,200 CNY / year', recipient: 'Authorized Insurer', refundable: 'Non-refundable', notes: 'Annual international student insurance plans', sourceUrl: scnuSource },
    ]) {
      await upsertFee(scnu.id, fee);
    }
    console.log('✓ Updated SCNU');
  }

  // 4. China Pharmaceutical University (CPU)
  const cpu = await prisma.university.findUnique({ where: { slug: 'cpu' } });
  if (cpu) {
    await prisma.university.update({
      where: { id: cpu.id },
      data: {
        chineseName: '中国药科大学',
        cscAgencyNumber: '10316',
        isCscDesignated: true,
        city: 'Nanjing',
        province: 'Jiangsu',
        location: 'Nanjing, Jiangsu Province, China',
      },
    });

    const cpuUgSrc = 'https://mp.weixin.qq.com/s/oze618gJ8b7LcABqsa2MpA';
    const cpuLangSrc = 'https://mp.weixin.qq.com/s/y1XFKpUuLMW-aBa7kkE1mQ';
    const cpuCscSrc = 'https://mp.weixin.qq.com/s/ABxvF_LyUeD84yRPDK5Wng';

    for (const prog of [
      { name: 'Pharmacy (BSc - English)', level: 'Bachelor', languages: 'English', duration: '4 years', intakes: 'September', subject: 'Pharmacy', tuition: 'CNY 25,000 / year', applicationDeadline: '2027-06-30', eligibility: JSON.stringify({ age: 'Under 25', language: 'IELTS 6.5+ / TOEFL 90+', csca: 'Math + Chemistry' }), sourceUrl: cpuUgSrc },
      { name: 'Clinical Pharmacy (English)', level: 'Bachelor', languages: 'English', duration: '5 years', intakes: 'September', subject: 'Pharmacy', tuition: 'CNY 25,000 / year', applicationDeadline: '2027-06-30', eligibility: JSON.stringify({ age: 'Under 25', language: 'IELTS 6.5+ / TOEFL 90+', csca: 'Math + Chemistry' }), sourceUrl: cpuUgSrc },
      { name: 'Cosmetic Science and Technology (English)', level: 'Bachelor', languages: 'English', duration: '4 years', intakes: 'September', subject: 'Cosmetic Science', tuition: 'CNY 25,000 / year', applicationDeadline: '2027-06-30', eligibility: JSON.stringify({ age: 'Under 25', language: 'IELTS 6.5+ / TOEFL 90+', csca: 'Math + Chemistry' }), sourceUrl: cpuUgSrc },
      { name: 'International Economics and Trade (English)', level: 'Bachelor', languages: 'English', duration: '4 years', intakes: 'September', subject: 'Economics & Trade', tuition: 'CNY 19,000 / year', applicationDeadline: '2027-06-30', eligibility: JSON.stringify({ age: 'Under 25', language: 'IELTS 6.5+ / TOEFL 90+', csca: 'Math' }), sourceUrl: cpuUgSrc },
      { name: 'Chinese Language Program (March 2027 · 5 Months)', level: 'Language', languages: 'Chinese', duration: '5 months (March–July 2027)', intakes: 'March', subject: 'Chinese Language', tuition: '7,000 RMB / semester', applicationDeadline: '2027-01-20', eligibility: JSON.stringify({ age: '≤ 40 years', academic: 'Senior high school diploma or above', visa: 'X2 Visa (DQ Form)' }), sourceUrl: cpuLangSrc },
    ]) {
      await upsertProgram(cpu.id, prog);
    }

    await upsertScholarship(cpu.id, {
      title: 'CPU-CSC High-Level Postgraduate Program (Type B · Agency 10316)',
      type: 'Chinese Government Scholarship',
      coverage: 'Full tuition, accommodation, comprehensive medical insurance, and monthly living stipend',
      amount: 'Full CSC Scholarship',
      condition: 'Master <35 (Bachelor), PhD <40 (Master). Chinese-taught HSK 4; English-taught TOEFL 90+ or IELTS 6.5+. CPU deadline 28 Feb 2027; CSC upload 15 Mar 2027 after pre-admission.',
      deadline: '28 February 2027',
      eligiblePrograms: JSON.stringify(['Master', 'PhD']),
      sourceUrl: cpuCscSrc,
      details: JSON.stringify({ agencyNumber: '10316', programCategory: 'Type B', cscUploadDeadline: '2027-03-15' }),
    });

    for (const fee of [
      { item: 'Application Fee (CPU UG & Language)', cost: '400 CNY', recipient: 'China Pharmaceutical University', refundable: 'Non-refundable if withdrawing', notes: 'Paid after pre-acceptance letter; waived for CSC', sourceUrl: cpuUgSrc },
      { item: 'Commitment Fee (CPU UG)', cost: '2,000 CNY', recipient: 'China Pharmaceutical University', refundable: 'Non-refundable if withdrawing', notes: 'Paid after pre-acceptance letter; waived for CSC', sourceUrl: cpuUgSrc },
      { item: 'Dormitory (Jiangning Campus - Double H1)', cost: '7,200 CNY / year', recipient: 'China Pharmaceutical University', refundable: 'Per housing policy', notes: 'Single G11: 12,000 CNY/yr; Single H1: 14,400 CNY/yr', sourceUrl: cpuUgSrc },
      { item: 'March 2027 Language Dormitory (5 Months)', cost: '2,500 RMB', recipient: 'China Pharmaceutical University', refundable: 'Per housing policy', notes: 'Payable after registration; 6-mo insurance at least 400 RMB', sourceUrl: cpuLangSrc },
      { item: 'Medical Insurance (CPU UG)', cost: '800 CNY / year', recipient: 'Authorized Insurer', refundable: 'Non-refundable', notes: 'Mandatory annual coverage', sourceUrl: cpuUgSrc },
    ]) {
      await upsertFee(cpu.id, fee);
    }
    console.log('✓ Updated CPU');
  }

  // 5. Shandong University (SDU)
  const sdu = await prisma.university.findUnique({ where: { slug: 'shandong-university' } });
  if (sdu) {
    await prisma.university.update({
      where: { id: sdu.id },
      data: {
        chineseName: '山东大学',
        cscAgencyNumber: '10422',
        isCscDesignated: true,
        city: 'Jinan',
        province: 'Shandong',
        location: 'Jinan, Shandong Province, China',
      },
    });

    const sduBaSrc = 'https://mp.weixin.qq.com/s/IfLvtAOsBX62dHuhAw4gIg';
    const sduMaSrc = 'https://mp.weixin.qq.com/s/K9N4i-3d6FiHpErv7xATpw';
    const sduPhdSrc = 'https://mp.weixin.qq.com/s/NBaoAqAZ0NBchFDePa80-Q';

    for (const prog of [
      { name: '2027 International Bachelor Programs (CSCA Required)', level: 'Bachelor', languages: 'Chinese, English', duration: '4–6 years', intakes: 'September', subject: 'Multiple Disciplines', tuition: 'Per istudy.sdu.edu.cn (indicative 18,000–45,000 RMB/yr)', applicationDeadline: '2027-05-31', eligibility: JSON.stringify({ csca: 'Mandatory for all UG applicants', language: 'HSK 5 ≥ 180 (TCSOL HSK 4 ≥ 210) or IELTS 6.0 / TOEFL 80 (DI C296)' }), sourceUrl: sduBaSrc },
      { name: '2027 International Master Programs', level: 'Master', languages: 'Chinese, English', duration: '2–3 years', intakes: 'September', subject: 'Multiple Disciplines', tuition: 'Per istudy.sdu.edu.cn (indicative 22,000–40,000 RMB/yr)', applicationDeadline: '2027-05-31', eligibility: JSON.stringify({ language: 'HSK 6 ≥ 180 (ICLE HSK 5 ≥ 180) or IELTS 6.0 / TOEFL 80 (DI C296); Surgery (Urinary) EN also needs HSK 4 ≥ 180' }), sourceUrl: sduMaSrc },
      { name: '2027 International Doctoral (PhD) Programs', level: 'PhD', languages: 'Chinese, English', duration: '3–4 years', intakes: 'September', subject: 'Multiple Disciplines', tuition: 'Per istudy.sdu.edu.cn (indicative 26,000–36,000 RMB/yr)', applicationDeadline: '2027-05-31', eligibility: JSON.stringify({ language: 'HSK 6 ≥ 210 or IELTS 6.0 / TOEFL 80 (DI C296)', transcripts: 'Both UG & Master diplomas + transcripts' }), sourceUrl: sduPhdSrc },
    ]) {
      await upsertProgram(sdu.id, prog);
    }

    for (const sch of [
      { title: 'Chinese Government Scholarship (CSC Type B) – SDU 2027', type: 'Chinese Government Scholarship', coverage: 'Full tuition, dorm, medical insurance, monthly stipend', amount: 'Full CSC Funding', condition: 'UG/Master/PhD. No adjustment needed to waive 50,000 RMB financial guarantee.', deadline: '6 February 2027', eligiblePrograms: JSON.stringify(['Bachelor', 'Master', 'PhD']), sourceUrl: sduMaSrc, details: JSON.stringify({ agencyNumber: '10422', programCategory: 'Type B' }) },
      { title: 'China Studies Program (CSP) – SDU Doctoral 2027', type: 'National Fellowship', coverage: 'Full doctoral funding for China Studies scholars', amount: 'Full Fellowship', condition: 'PhD applicants only; non-adjustment applicants exempt from 50,000 RMB deposit.', deadline: '28 February 2027', eligiblePrograms: JSON.stringify(['PhD']), sourceUrl: sduPhdSrc },
      { title: 'Jinan Sister City Scholarship – SDU 2027', type: 'Municipal Scholarship', coverage: 'Municipal scholarship per official SDU guidelines', amount: 'Per SDU award notice', condition: 'Open to Bachelor, Master, and Doctoral applicants.', deadline: '1 March 2027', eligiblePrograms: JSON.stringify(['Bachelor', 'Master', 'PhD']), sourceUrl: sduMaSrc },
      { title: 'International Confucian Association Scholarship – SDU 2027', type: 'Foundation Scholarship', coverage: 'Scholarship per official notice; exempt from 50,000 RMB deposit if non-adjustment', amount: 'Per award notice', condition: 'Master applicants.', deadline: '1 April 2027', eligiblePrograms: JSON.stringify(['Master']), sourceUrl: sduMaSrc },
      { title: 'Shandong University Scholarship for Outstanding International Students (2027)', type: 'University Merit Scholarship', coverage: 'Institutional tuition/living support per annual SDU notice', amount: 'Merit-tiered', condition: 'Bachelor, Master, and Doctoral applicants.', deadline: '1 April 2027', eligiblePrograms: JSON.stringify(['Bachelor', 'Master', 'PhD']), sourceUrl: sduMaSrc },
      { title: 'International Chinese Language Teachers Scholarship (CIS) – SDU 2027', type: 'CIS / Confucius Institute Scholarship', coverage: 'Full scholarship per CIS standards', amount: 'Full Funding', condition: 'Bachelor & Master Chinese Language Education tracks.', deadline: '15 May 2027', eligiblePrograms: JSON.stringify(['Bachelor', 'Master']), sourceUrl: sduMaSrc },
    ]) {
      await upsertScholarship(sdu.id, sch);
    }

    for (const fee of [
      { item: 'Application Fee (SDU 2027)', cost: '400 RMB', recipient: 'Shandong University', refundable: 'Non-refundable', notes: 'Paid after receiving pre-admission email', sourceUrl: sduMaSrc },
      { item: 'On-Campus Accommodation (SDU)', cost: '23–45 RMB / person / day', recipient: 'Shandong University', refundable: 'Per housing policy', notes: 'Varies by room type & campus', sourceUrl: sduMaSrc },
    ]) {
      await upsertFee(sdu.id, fee);
    }
    console.log('✓ Updated SDU');
  }

  // 6. Dalian University of Foreign Languages (DUFL)
  const dufl = await prisma.university.findUnique({ where: { slug: 'dalian-university-of-foreign-languages' } });
  if (dufl) {
    await prisma.university.update({
      where: { id: dufl.id },
      data: {
        chineseName: '大连外国语大学',
        cscAgencyNumber: '10172',
        isCscDesignated: true,
        city: 'Dalian',
        province: 'Liaoning',
        location: 'Dalian, Liaoning Province, China',
        logo: '/images/universities/logos/dalian-university-of-foreign-languages.webp',
      },
    });

    const duflUgSrc = 'https://mp.weixin.qq.com/s/_vo9RJaDcBn58FvLovgMiA';
    const duflLangSrc = 'https://mp.weixin.qq.com/s/ZpNlSfUEgvN_0zBy_k76zw';

    for (const prog of [
      { name: 'Chinese (Chinese Culture / International Trade / International Education)', level: 'Bachelor', languages: 'Chinese', duration: '4 years', intakes: 'September', subject: 'Chinese Language & Trade', tuition: '21,400 RMB / academic year', applicationDeadline: '2027-05-31', eligibility: JSON.stringify({ age: '18–25', language: 'HSK 4 ≥ 180 + HSKK Intermediate (Chinese Intl Ed)', csca: 'Humanities Chinese & Mathematics (both in Chinese)' }), sourceUrl: duflUgSrc },
      { name: 'Chinese Language Study Program (Long-Term & Short-Term)', level: 'Language', languages: 'Chinese', duration: '1 week – 2 years', intakes: 'March, September', subject: 'Chinese Language', tuition: '9,750 RMB / semester; 17,900 RMB / year (1 wk: 2,250 RMB)', applicationDeadline: '2027-06-15', eligibility: JSON.stringify({ levels: 'Beginner, Primary C/B/A, Intermediate C/B/A, Advanced B/A', marchDeadline: 'End of December', septemberDeadline: 'Mid-June 2027', visa: '≤1 sem X2 (no physical exam); >1 sem X1' }), sourceUrl: duflLangSrc },
    ]) {
      await upsertProgram(dufl.id, prog);
    }

    for (const fee of [
      { item: 'Registration Fee (DUFL First Year)', cost: '400 RMB', recipient: 'DUFL', refundable: 'Non-refundable', notes: 'Paid after admission via WeChat/Alipay QR (first year only)', sourceUrl: duflUgSrc },
      { item: 'Undergraduate Tuition (DUFL)', cost: '21,400 RMB / academic year', recipient: 'DUFL', refundable: 'Per university policy', notes: 'Charged by academic year', sourceUrl: duflUgSrc },
      { item: 'Chinese Language Tuition (1 Semester / 1 Year)', cost: '9,750 RMB / sem; 17,900 RMB / year', recipient: 'DUFL', refundable: 'Per university policy', notes: 'Short-term: 1wk 2,250 | 2wk 3,150 | 3wk 3,650 | 4wk 4,200 | 2mo 6,400 | 3mo 8,100 RMB', sourceUrl: duflLangSrc },
      { item: 'Dormitory – 6-Person Suite (North / South)', cost: '4,500–4,800 RMB / semester / person', recipient: 'DUFL', refundable: 'Per housing policy', notes: 'Based on 120-day semester; North Twin 4,800 RMB/sem; North Single 8,400 RMB/sem', sourceUrl: duflLangSrc },
      { item: 'Dormitory – New Building Single (Type A / B / C)', cost: '12,000–14,000 RMB / semester', recipient: 'DUFL', refundable: 'Per housing policy', notes: 'Monthly: 3,300–3,900 RMB; Daily: 160 RMB', sourceUrl: duflLangSrc },
    ]) {
      await upsertFee(dufl.id, fee);
    }
    console.log('✓ Updated DUFL');
  }

  await prisma.$disconnect();
  console.log('--- ALL BATCH 8 UNIVERSITIES SYNCED SUCCESSFULLY ---');
}

syncBatch8().catch((err) => {
  console.error(err);
  process.exit(1);
});
