'use client';

import { useEffect } from 'react';
import { CONSENT_CHANGE_EVENT } from '@/components/CookieConsent';
import { isAnalyticsConsentAccepted } from '@/lib/tracking-consent';

// Loads Google Tag Manager and/or GA4 at runtime using IDs from admin Settings
// (DB) or environment. Changing them in /admin/settings takes effect on next
// page load — no rebuild required.
//
// Bootstrapping is deferred until after window `load` + idle/first interaction
// so that visitors in regions where Google domains are unreachable (such as
// mainland China) finish loading the page cleanly without a hanging spinner.
export default function GoogleTags() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const flag = window as unknown as { __googleTagsLoaded?: boolean };
    let cancelled = false;

    const load = async () => {
      if (cancelled) return;
      if (!isAnalyticsConsentAccepted()) return;
      if (flag.__googleTagsLoaded) return;
      try {
        const res = await fetch('/api/public-config');
        if (!res.ok || cancelled) return;
        const { gtmId, ga4Id } = await res.json();
        if ((!gtmId && !ga4Id) || cancelled || flag.__googleTagsLoaded) return;
        flag.__googleTagsLoaded = true;

        // Google Tag Manager
        if (gtmId) {
          const w = window as unknown as { dataLayer?: unknown[] };
          w.dataLayer = w.dataLayer || [];
          w.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
          const s = document.createElement('script');
          s.async = true;
          s.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`;
          document.head.appendChild(s);
        }

        // GA4 (gtag.js) — only if GTM isn't already managing GA4
        if (ga4Id && !gtmId) {
          const s = document.createElement('script');
          s.async = true;
          s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4Id)}`;
          document.head.appendChild(s);
          const w = window as unknown as { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void };
          w.dataLayer = w.dataLayer || [];
          w.gtag = (...args: unknown[]) => { w.dataLayer!.push(args); };
          w.gtag('js', new Date());
          w.gtag('config', ga4Id);
        }
      } catch {
        /* analytics must never break the page */
      }
    };

    let timeoutId: number | undefined;
    let idleId: number | undefined;
    let started = false;
    const win = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    const cleanupTriggers = () => {
      window.removeEventListener('load', scheduleIdle);
      window.removeEventListener('scroll', triggerLoad);
      window.removeEventListener('pointerdown', triggerLoad);
      window.removeEventListener('keydown', triggerLoad);
      window.removeEventListener('touchstart', triggerLoad);
      if (idleId !== undefined && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
        idleId = undefined;
      }
      if (timeoutId !== undefined) {
        window.clearTimeout(timeoutId);
        timeoutId = undefined;
      }
    };

    function triggerLoad() {
      if (started || cancelled) return;
      started = true;
      cleanupTriggers();
      void load();
    }

    function scheduleIdle() {
      if (started || cancelled) return;
      if (typeof win.requestIdleCallback === 'function') {
        idleId = win.requestIdleCallback(triggerLoad, { timeout: 2500 });
      } else {
        timeoutId = window.setTimeout(triggerLoad, 1500);
      }
    }

    if (document.readyState === 'complete') {
      scheduleIdle();
    } else {
      window.addEventListener('load', scheduleIdle, { once: true });
    }
    window.addEventListener('scroll', triggerLoad, { passive: true, once: true });
    window.addEventListener('pointerdown', triggerLoad, { passive: true, once: true });
    window.addEventListener('keydown', triggerLoad, { passive: true, once: true });
    window.addEventListener('touchstart', triggerLoad, { passive: true, once: true });

    const handleConsentChange = (event: Event) => {
      if ((event as CustomEvent<{ accepted?: boolean }>).detail?.accepted === true) {
        triggerLoad();
      }
    };
    window.addEventListener(CONSENT_CHANGE_EVENT, handleConsentChange);

    return () => {
      cancelled = true;
      cleanupTriggers();
      window.removeEventListener(CONSENT_CHANGE_EVENT, handleConsentChange);
    };
  }, []);

  return null;
}
