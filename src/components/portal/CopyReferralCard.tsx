'use client';

import React, { useState } from 'react';
import { Check, Copy, Download, QrCode } from 'lucide-react';

export function CopyReferralCard({
  agencyCode,
  registerUrl,
  qrDataUrl,
  brandName,
  isWhiteLabel,
}: {
  agencyCode: string;
  registerUrl: string;
  qrDataUrl: string;
  brandName?: string;
  isWhiteLabel?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(registerUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  return (
    <div className="ap-card p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-[15px] font-bold text-ink">My student intake link</h3>
          <p className="mt-0.5 text-xs text-ink-soft">
            Students who register through this link are automatically tagged to your agency (
            <span className="font-semibold text-ink">{agencyCode}</span>).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowQr((v) => !v)}
          className="inline-flex items-center gap-1 rounded-lg border border-rule bg-surface-subtle px-2.5 py-1.5 text-xs font-semibold text-ink-soft transition hover:border-brand-300 hover:text-brand-800"
        >
          <QrCode className="h-3.5 w-3.5" />
          <span>{showQr ? 'Hide QR' : 'QR'}</span>
        </button>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <input
          type="text"
          readOnly
          value={registerUrl}
          className="input-field py-2 text-xs font-mono text-ink-soft"
          aria-label="Agency student registration link"
        />
        <button
          type="button"
          onClick={handleCopy}
          className="btn-outline shrink-0 px-3 py-2 text-xs"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-jade-600" /> Copied
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" /> Copy
            </>
          )}
        </button>
      </div>

      {showQr && (
        <div className="mt-3 flex items-center gap-4 rounded-lg border border-rule bg-surface-subtle p-3">
          <img
            src={qrDataUrl}
            alt={`Student registration QR for ${agencyCode}`}
            className="h-24 w-24 rounded-md border border-rule bg-white p-1"
          />
          <div className="text-xs text-ink-soft">
            <p className="font-semibold text-ink">Print or share on WhatsApp</p>
            <p className="mt-1 leading-relaxed">
              Ideal for education fairs and walk-in counseling desks.
            </p>
            <a
              href={qrDataUrl}
              download={`${(isWhiteLabel && brandName ? brandName : 'partner')
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '') || 'partner'}-intake-${agencyCode}.png`}
              className="mt-2 inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline"
            >
              <Download className="h-3.5 w-3.5" /> Download PNG
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
