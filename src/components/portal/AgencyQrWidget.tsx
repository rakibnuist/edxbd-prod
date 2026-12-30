'use client';

import React, { useState } from 'react';
import { Check, Copy, Printer, QrCode } from 'lucide-react';

export function AgencyQrWidget({
  agencyCode,
  agencyName,
  qrDataUrl,
  registerPath,
}: {
  agencyCode: string;
  agencyName: string;
  qrDataUrl: string;
  registerPath: string;
}) {
  const [copied, setCopied] = useState(false);

  const getFullUrl = () => {
    if (typeof window !== 'undefined') {
      return `${window.location.origin}${registerPath}`;
    }
    return `https://eduexpressint.com${registerPath}`;
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(getFullUrl());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const printQr = () => {
    const win = window.open('', '_blank', 'width=520,height=640');
    if (!win) return;
    win.document.write(`
      <html>
        <head><title>Student Registration QR — ${agencyName}</title></head>
        <body style="font-family:system-ui,sans-serif;text-align:center;padding:40px;">
          <h2 style="margin:0;color:#0b2b45;">${agencyName}</h2>
          <p style="color:#475569;font-size:14px;">Scan to Register Your Study Abroad Profile</p>
          <img src="${qrDataUrl}" alt="Student Registration QR" style="width:260px;height:260px;margin:16px auto;display:block;" />
          <p style="font-family:monospace;font-size:13px;color:#12436b;">${getFullUrl()}</p>
          <p style="font-size:11px;color:#64748b;margin-top:20px;">Powered by EduExpress Global (${agencyCode})</p>
          <script>window.onload=function(){window.print();}</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div className="card p-5">
      <div className="flex items-center gap-2">
        <QrCode className="h-4 w-4 text-brand-700" />
        <h2 className="font-display text-sm font-bold text-ink">
          Student Registration QR Code
        </h2>
      </div>
      <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
        Place at your office desk or share online — students self-register directly into your
        agency’s CRM.
      </p>
      <div className="mt-3 flex items-center gap-4">
        <img
          src={qrDataUrl}
          alt="Agency student self-registration QR"
          className="h-24 w-24 shrink-0 rounded-lg border border-rule bg-white p-1"
        />
        <div className="flex flex-1 flex-col gap-2">
          <button
            type="button"
            onClick={copyLink}
            className="btn-outline w-full py-1.5 text-xs"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-jade-600" /> Link Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" /> Copy Student Link
              </>
            )}
          </button>
          <button
            type="button"
            onClick={printQr}
            className="btn-navy w-full py-1.5 text-xs"
          >
            <Printer className="h-3.5 w-3.5" /> Print Office QR
          </button>
        </div>
      </div>
    </div>
  );
}
