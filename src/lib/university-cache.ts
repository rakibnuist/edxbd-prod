import { revalidatePath, revalidateTag } from 'next/cache';
import { invalidateMemoryCache } from '@/lib/memory-ttl-cache';

export function revalidateUniversityPages(slug: string) {
  invalidateMemoryCache('universities:');
  revalidateTag('universities', 'max');
  revalidatePath(`/universities/${slug}`);
  revalidatePath('/universities');
  revalidatePath('/china-universities');
  revalidatePath('/sitemaps/universities.xml');
}
