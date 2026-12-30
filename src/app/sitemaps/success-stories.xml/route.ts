import { sitemapResponse } from '@/lib/sitemap-xml';
import prisma from '@/lib/prisma';
import { publicTestimonialWhere } from '@/lib/testimonial-visibility';

export async function GET() {
  try {
    const published = publicTestimonialWhere();
    const [allAgg, chinaAgg] = await Promise.all([
      prisma.testimonial.aggregate({ where: published, _count: { id: true }, _max: { updatedAt: true } }),
      prisma.testimonial.aggregate({
        where: { AND: [published, { country: { contains: 'China' } }] },
        _count: { id: true },
        _max: { updatedAt: true },
      }),
    ]);
    const allLastmod = allAgg._max.updatedAt?.toISOString().slice(0, 10) ?? '2026-11-15';
    const chinaLastmod = chinaAgg._max.updatedAt?.toISOString().slice(0, 10) ?? '2026-11-15';
    return sitemapResponse([
      ...(allAgg._count.id ? [{ loc: 'https://eduexpressint.com/success-stories', lastmod: allLastmod }] : []),
      ...(chinaAgg._count.id ? [{ loc: 'https://eduexpressint.com/china-success-stories', lastmod: chinaLastmod }] : []),
    ]);
  } catch {
    return sitemapResponse([]);
  }
}
