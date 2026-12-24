// 12 WeChat Batch 8 Guides & University Metadata Upserts (2027 Admissions)
// Strict zero-competitor, transparent regional eligibility, rich SEO & FAQ schema support

import { WECHAT_BATCH8_12_GUIDES_DATA } from '../../src/data/newWechatBatch8Guides2027.ts';

export const WECHAT_BATCH8_12_GUIDE_SPECS = Object.values(WECHAT_BATCH8_12_GUIDES_DATA).map((guide) => ({
  slug: guide.slug,
  title: guide.title,
  metaTitle: guide.metaTitle,
  metaDescription: guide.metaDescription,
  excerpt: guide.excerpt,
  category: guide.category,
  categories: guide.categories,
  tags: guide.tags,
  author: guide.author,
  reviewer: guide.reviewer,
  featuredImage: guide.featuredImage,
  sourceUrls: guide.sourceUrls,
  deadlineAt: guide.deadlineAt,
  content: guide.content,
}));

export async function upsertWechatBatch8Universities(prisma) {
  let changes = 0;

  const updates = [
    {
      slug: 'guangxi-normal-university',
      data: {
        chineseName: '广西师范大学',
        cscAgencyNumber: '10602',
        isCscDesignated: true,
        aliases: JSON.stringify(['GXNU', 'Guangxi Normal University', '广西师范大学']),
        legacySlugs: JSON.stringify(['gxnu']),
        city: 'Guilin',
        province: 'Guangxi',
        location: 'Guilin, Guangxi, China',
        logo: '/images/universities/logos/guangxi-normal-university.webp',
      },
      label: 'GXNU',
    },
    {
      slug: 'shanghai-university',
      data: {
        chineseName: '上海大学',
        cscAgencyNumber: '10280',
        isCscDesignated: true,
        aliases: JSON.stringify(['SHU', 'Shanghai University', '上海大学']),
        legacySlugs: JSON.stringify(['shu']),
        city: 'Shanghai',
        province: 'Shanghai',
        location: 'Shanghai, China',
        logo: '/images/universities/logos/shanghai-university.webp',
      },
      label: 'SHU',
    },
    {
      slug: 'south-china-normal-university',
      data: {
        chineseName: '华南师范大学',
        cscAgencyNumber: '10574',
        isCscDesignated: true,
        aliases: JSON.stringify(['SCNU', 'South China Normal University', '华南师范大学']),
        legacySlugs: JSON.stringify(['scnu']),
        city: 'Guangzhou',
        province: 'Guangdong',
        location: 'Guangzhou, Guangdong Province, China',
        logo: '/images/universities/logos/south-china-normal-university.webp',
      },
      label: 'SCNU',
    },
    {
      slug: 'cpu',
      data: {
        chineseName: '中国药科大学',
        cscAgencyNumber: '10316',
        isCscDesignated: true,
        aliases: JSON.stringify(['CPU', 'China Pharmaceutical University', '中国药科大学']),
        legacySlugs: JSON.stringify(['china-pharmaceutical-university']),
        city: 'Nanjing',
        province: 'Jiangsu',
        location: 'Nanjing, Jiangsu Province, China',
      },
      label: 'CPU',
    },
    {
      slug: 'shandong-university',
      data: {
        chineseName: '山东大学',
        cscAgencyNumber: '10422',
        isCscDesignated: true,
        aliases: JSON.stringify(['SDU', 'Shandong University', '山东大学']),
        legacySlugs: JSON.stringify(['sdu']),
        city: 'Jinan',
        province: 'Shandong',
        location: 'Jinan, Shandong Province, China',
      },
      label: 'SDU',
    },
    {
      slug: 'dalian-university-of-foreign-languages',
      data: {
        chineseName: '大连外国语大学',
        cscAgencyNumber: '10172',
        isCscDesignated: true,
        aliases: JSON.stringify(['DUFL', 'DLUFL', 'Dalian University of Foreign Languages', '大连外国语大学']),
        legacySlugs: JSON.stringify(['dufl', 'dlufl']),
        city: 'Dalian',
        province: 'Liaoning',
        location: 'Dalian, Liaoning Province, China',
        logo: '/images/universities/logos/dalian-university-of-foreign-languages.webp',
      },
      label: 'DUFL',
    },
  ];

  for (const item of updates) {
    const existing = await prisma.university.findUnique({ where: { slug: item.slug } });
    if (existing) {
      await prisma.university.update({
        where: { id: existing.id },
        data: item.data,
      });
      changes++;
      console.log(`✓ Synced ${item.label} in seo hygiene`);
    }
  }

  return changes;
}
