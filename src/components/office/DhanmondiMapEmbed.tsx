'use client';

import { useState } from 'react';
import { ExternalLink, MapPin } from 'lucide-react';
import { DEFAULT_OFFICE_LATITUDE, DEFAULT_OFFICE_LONGITUDE } from '@/lib/office-location';

const EMBED_MAP_URL = `https://maps.google.com/maps?q=${DEFAULT_OFFICE_LATITUDE},${DEFAULT_OFFICE_LONGITUDE}&t=&z=16&ie=UTF8&iwloc=&output=embed`;

/**
 * Click-to-load Google Maps facade.
 * Avoids auto-loading maps.google.com iframes on initial page load so visitors
 * in regions where Google domains are unreachable (e.g., mainland China) never
 * experience hanging connections, while keeping full interactive Maps one click away.
 */
export default function DhanmondiMapEmbed({
  officeName,
  address,
  directionsHref,
}: {
  officeName: string;
  address: string;
  directionsHref: string;
}) {
  const [loaded, setLoaded] = useState(false);

  if (loaded) {
    return (
      <iframe
        src={EMBED_MAP_URL}
        title="EduExpress International Dhanmondi Office location map"
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        className="h-[340px] w-full border-0 lg:h-full lg:min-h-[380px]"
      />
    );
  }

  return (
    <div className="relative flex h-[340px] w-full flex-col justify-between overflow-hidden bg-gradient-to-br from-[#071f33] via-[#0c3556] to-[#12436b] p-6 text-white sm:p-8 lg:h-full lg:min-h-[380px]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.45) 1px, transparent 0)',
          backgroundSize: '24px 24px',
        }}
      />

      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 rounded-full border border-lime/35 bg-lime/15 px-3.5 py-1.5 text-xs font-bold text-lime">
          <MapPin size={14} aria-hidden="true" /> Dhanmondi 4/A · Dhaka 1209
        </span>
        <span className="font-mono text-xs text-white/70">
          {DEFAULT_OFFICE_LATITUDE.toFixed(4)}° N, {DEFAULT_OFFICE_LONGITUDE.toFixed(4)}° E
        </span>
      </div>

      <div className="relative my-auto py-4">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-lime">
          Head Office Location
        </p>
        <p className="mt-2 font-display text-2xl font-black leading-tight text-white sm:text-[28px]">
          {officeName}
        </p>
        <p className="mt-2 max-w-md text-[14.5px] leading-6 text-white/85">
          {address}
        </p>
        <p className="mt-3 text-xs leading-5 text-white/70">
          Off Satmasjid Road · 3–6 min from Science Lab, Jigatola &amp; LabAid Hospital.
        </p>
      </div>

      <div className="relative flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setLoaded(true)}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-lime px-5 text-sm font-extrabold text-petrol-800 transition hover:bg-lime-hover"
        >
          <MapPin size={15} aria-hidden="true" />
          Load interactive Google Map
        </button>
        <a
          href={directionsHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white transition hover:bg-white/20"
        >
          Open Google Maps
          <ExternalLink size={14} aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
