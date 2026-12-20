'use client';

import { useSyncExternalStore } from 'react';
import Image from 'next/image';
import Link from 'next/link';

export type UniversityLogoTickerItem = {
  slug: string;
  name: string;
  logo: string;
};

export type UniversityLogoTickerRow = {
  id: string;
  items: UniversityLogoTickerItem[];
  reverse?: boolean;
  durationSeconds: number;
};

const emptySubscribe = () => () => {};
const useIsHydrated = () => useSyncExternalStore(emptySubscribe, () => true, () => false);

/**
 * Client-bounded infinite university logo marquee.
 *
 * Keeping the marquee behind a client boundary lets Next.js serialize only the
 * compact `{ slug, name, logo }` JSON array in the RSC payload instead of two
 * full server-rendered `<Link><Image /></Link>` trees. The duplicate visual
 * loop track mounts on hydration, cutting initial SSR HTML size in half while
 * keeping every university logo visible with JavaScript disabled.
 */
export default function UniversityLogoTicker({
  rows,
  className = 'mt-6 flex flex-col gap-3.5',
  cardClassName = 'flex h-16 w-[148px] items-center justify-center rounded-2xl border border-slate-200/70 bg-white px-4 py-2 shadow-[0_2px_10px_rgba(15,58,92,0.04)] transition hover:border-petrol-800/40 hover:shadow-md',
}: {
  rows: UniversityLogoTickerRow[];
  className?: string;
  cardClassName?: string;
}) {
  const hydrated = useIsHydrated();
  const copies = hydrated ? [0, 1] : [0];

  return (
    <div className={`home-ticker ${className}`}>
      {rows.map(row => (
        <div
          key={row.id}
          className={`${row.reverse ? 'home-ticker-track-reverse' : 'home-ticker-track'} items-center`}
          style={{
            ['--ticker-duration' as string]: `${row.durationSeconds}s`,
            ...(hydrated ? {} : { animation: 'none' }),
          }}
        >
          {copies.map(copy => (
            <ul
              key={copy}
              className="flex shrink-0 items-center gap-4 pr-4"
              aria-hidden={copy === 1 ? true : undefined}
              inert={copy === 1 ? true : undefined}
            >
              {row.items.map(item => (
                <li key={`${item.slug}-${row.id}-${copy}`} className="shrink-0">
                  <Link
                    href={`/universities/${item.slug}`}
                    title={item.name}
                    className={cardClassName}
                  >
                    <Image
                      src={item.logo}
                      alt={`${item.name} logo`}
                      width={116}
                      height={48}
                      sizes="116px"
                      unoptimized
                      loading="lazy"
                      decoding="async"
                      className="max-h-11 w-auto max-w-[116px] object-contain"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          ))}
        </div>
      ))}
    </div>
  );
}
