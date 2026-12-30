'use client';

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Sparkles } from 'lucide-react';

const LLMS_SOURCE_URL = 'https://eduexpressint.com/llms.txt';

const PRESETS: { id: string; label: string; prompt: string }[] = [
  {
    id: 'what-we-do',
    label: 'What we do',
    prompt:
      'What does EduExpress International do, and what are their written guarantees and service fees?',
  },
  {
    id: 'china-visa-first',
    label: 'China Visa-First',
    prompt:
      "How does EduExpress International's China Visa-First policy (BDT 0 service fee before visa) work?",
  },
  {
    id: 'malaysia-free',
    label: 'Malaysia BDT 0',
    prompt:
      'Is EduExpress International consultancy really BDT 0 (free) for studying in Malaysia from Bangladesh?',
  },
  {
    id: 'universities-csc',
    label: 'Universities & CSC',
    prompt:
      'Which Chinese and Malaysian universities and CSC scholarships can Bangladeshi students apply to through EduExpress International?',
  },
];

type ExternalAiProvider = {
  id: string;
  name: string;
  buildHref: (encoded: string) => string;
  icon: React.ReactNode;
};

const EXTERNAL_AIS: ExternalAiProvider[] = [
  {
    id: 'google-ai',
    name: 'Google AI',
    buildHref: (encoded) => `https://www.google.com/search?udm=50&q=${encoded}`,
    icon: (
      <svg viewBox="0 0 24 24" className="size-5 shrink-0" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        />
        <path
          fill="#34A853"
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        />
        <path
          fill="#FBBC05"
          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        />
        <path
          fill="#EA4335"
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        />
      </svg>
    ),
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    buildHref: (encoded) => `https://chatgpt.com/?hints=search&q=${encoded}`,
    icon: (
      <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-[#0d0d0d]" fill="currentColor" aria-hidden="true">
        <path d="M22.28 9.82a5.98 5.98 0 0 0-.52-4.91 6.05 6.05 0 0 0-6.51-2.9A6.07 6.07 0 0 0 4.98 4.18a5.98 5.98 0 0 0-4 2.9 6.05 6.05 0 0 0 .74 7.1 5.98 5.98 0 0 0 .51 4.91 6.05 6.05 0 0 0 6.51 2.9 5.98 5.98 0 0 0 4.5 2.01 6.06 6.06 0 0 0 5.77-4.21 5.99 5.99 0 0 0 4-2.9 6.06 6.06 0 0 0-.73-7.07zm-9.02 12.6a4.48 4.48 0 0 1-2.88-1.04l.14-.08 4.78-2.76a.8.8 0 0 0 .39-.68v-6.74l2.02 1.17a.07.07 0 0 1 .04.05v5.58a4.5 4.5 0 0 1-4.49 4.5zm-9.66-4.13a4.47 4.47 0 0 1-.53-3.01l.14.09 4.78 2.75a.77.77 0 0 0 .78 0l5.84-3.37v2.33a.08.08 0 0 1-.03.06l-4.83 2.79a4.5 4.5 0 0 1-6.15-1.64zM2.34 7.9a4.49 4.49 0 0 1 2.37-1.97V11.6a.77.77 0 0 0 .39.68l5.81 3.35-2.02 1.17a.08.08 0 0 1-.07 0l-4.83-2.79A4.5 4.5 0 0 1 2.34 7.9zm16.6 3.86-5.84-3.38 2.02-1.16a.08.08 0 0 1 .07 0l4.83 2.79a4.49 4.49 0 0 1-.68 8.1v-5.67a.79.79 0 0 0-.4-.68zm2.01-3.02-.14-.09-4.77-2.78a.78.78 0 0 0-.79 0L9.41 9.23V6.9a.07.07 0 0 1 .03-.06l4.83-2.79a4.5 4.5 0 0 1 6.68 4.66zM8.31 12.86 6.29 11.7a.08.08 0 0 1-.04-.06V6.07a4.5 4.5 0 0 1 7.38-3.45l-.14.08-4.78 2.76a.8.8 0 0 0-.39.68zm1.1-2.36 2.6-1.5 2.6 1.5v3l-2.6 1.5-2.6-1.5z" />
      </svg>
    ),
  },
  {
    id: 'claude',
    name: 'Claude',
    buildHref: (encoded) => `https://claude.ai/new?q=${encoded}`,
    icon: (
      <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-[#D97757]" fill="currentColor" aria-hidden="true">
        <path d="M12 2l1.6 6.6 5.6-3.9-3.9 5.6L22 12l-6.7 1.7 3.9 5.6-5.6-3.9L12 22l-1.6-6.6-5.6 3.9 3.9-5.6L2 12l6.7-1.7-3.9-5.6 5.6 3.9L12 2z" />
      </svg>
    ),
  },
  {
    id: 'grok',
    name: 'Grok',
    buildHref: (encoded) => `https://grok.com/?q=${encoded}`,
    icon: (
      <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-[#0d0d0d]" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="8.2" />
        <path d="M7.2 18.8 18.8 5.2" />
      </svg>
    ),
  },
  {
    id: 'perplexity',
    name: 'Perplexity',
    buildHref: (encoded) => `https://www.perplexity.ai/search?q=${encoded}`,
    icon: (
      <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-[#1FB8CD]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3v18M5.5 7.5 12 12l6.5-4.5M5.5 7.5v7L12 19l6.5-4.5v-7M5.5 14.5 12 10l6.5 4.5" />
      </svg>
    ),
  },
];

export default function AskAiAboutUs() {
  const [question, setQuestion] = useState(PRESETS[0].prompt);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [question]);

  const trimmed = question.trim() || PRESETS[0].prompt;
  const encodedQuery = encodeURIComponent(`${trimmed}\nSource: ${LLMS_SOURCE_URL}`);

  const handleAskDisha = (e?: FormEvent) => {
    e?.preventDefault();
    const prompt = question.trim() || PRESETS[0].prompt;
    window.dispatchEvent(new CustomEvent('eduexpress:ask-disha', { detail: { prompt } }));
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleAskDisha();
    }
  };

  return (
    <section
      aria-labelledby="ask-ai-about-us-title"
      className="relative mb-12 overflow-hidden rounded-[28px] border border-white/12 bg-white/[0.04] p-6 shadow-[0_24px_60px_-34px_rgba(0,0,0,0.8)] backdrop-blur-sm sm:p-8 lg:px-11 lg:py-10"
    >
      {/* Subtle Brand Radial Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 size-[320px] rounded-full bg-sky-400/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-24 size-[300px] rounded-full bg-lime/15 blur-3xl"
      />

      {/* Oversized Sparkle Watermark */}
      <svg
        aria-hidden="true"
        viewBox="0 0 120 120"
        className="pointer-events-none absolute -bottom-10 -left-8 size-56 text-sky-200 opacity-[0.06]"
        fill="currentColor"
      >
        <path d="M56 6c4 30 14 40 44 44-30 4-40 14-44 44-4-30-14-40-44-44 30-4 40-14 44-44z" />
      </svg>

      <div className="relative grid items-center gap-7 lg:grid-cols-[minmax(0,4fr)_minmax(0,8.5fr)] lg:gap-12">
        {/* Left Intro */}
        <div>
          <span className="inline-flex size-12 items-center justify-center rounded-[15px] bg-gradient-to-br from-lime via-emerald-300 to-sky-400 text-petrol-900 shadow-[0_14px_28px_-12px_rgba(159,232,112,0.7)]">
            <Sparkles size={24} strokeWidth={2.25} aria-hidden="true" />
          </span>

          <h2
            id="ask-ai-about-us-title"
            className="mt-4 font-display text-[26px] font-black leading-[1.14] tracking-[-0.02em] text-white sm:text-[32px]"
          >
            Ask AI about us
          </h2>

          <p className="mt-2.5 max-w-[34ch] text-[14.5px] leading-relaxed text-sky-100/80 sm:text-[15px]">
            Our advisor Disha answers right here — or verify EduExpress independently on the AI you already use.
          </p>
        </div>

        {/* Right Interactive Composer + Presets + External AI Cards */}
        <div className="min-w-0">
          <form
            onSubmit={handleAskDisha}
            className="flex flex-col gap-2 rounded-[20px] border-2 border-transparent bg-white p-1.5 pl-4 shadow-[0_20px_44px_-26px_rgba(0,0,0,0.7)] transition focus-within:border-lime sm:flex-row sm:items-center"
          >
            <textarea
              ref={textareaRef}
              rows={1}
              maxLength={300}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={handleKeyDown}
              aria-label="Your question about EduExpress International"
              placeholder="Ask about fees, China Visa-First, Malaysia BDT 0, or scholarships..."
              className="min-h-[44px] w-full flex-1 resize-none bg-transparent py-2.5 pr-2 text-[15px] font-medium leading-snug text-petrol-900 outline-none placeholder:text-slate-400"
            />

            <button
              type="submit"
              aria-label="Ask Disha AI Study Advisor"
              className="inline-flex h-12 shrink-0 items-center justify-center gap-2.5 rounded-[14px] bg-gradient-to-r from-[#0b2b45] to-[#164f7c] pl-2 pr-4 text-[14.5px] font-bold text-white shadow-sm transition hover:from-[#0f3a5c] hover:to-[#1d6399] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
            >
              <span className="grid size-8 place-items-center rounded-[10px] bg-lime text-[10.5px] font-black tracking-tight text-petrol-900">
                EDX
              </span>
              <span>Ask Disha</span>
            </button>
          </form>

          {/* 4 Preset Question Chips */}
          <div
            role="group"
            aria-label="Questions to choose from"
            className="mt-3.5 flex flex-wrap gap-2"
          >
            {PRESETS.map((preset) => {
              const active = question.trim() === preset.prompt;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setQuestion(preset.prompt)}
                  className={`min-h-9 rounded-full border px-3.5 text-[13px] font-semibold transition-all ${
                    active
                      ? 'border-white bg-white text-petrol-900 shadow-xs'
                      : 'border-white/20 bg-white/[0.06] text-sky-100/90 hover:border-white/40 hover:bg-white/[0.12] hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* "Or ask" Divider */}
          <div className="mt-4 flex items-center gap-3 text-[12.5px] font-semibold text-sky-100/75">
            <span className="shrink-0">Or ask</span>
            <span aria-hidden="true" className="h-px flex-1 bg-white/15" />
          </div>

          {/* 5 External AI Brand Cards */}
          <div className="mt-3 grid grid-cols-2 gap-2 xs:grid-cols-3 sm:grid-cols-5">
            {EXTERNAL_AIS.map((ai) => (
              <a
                key={ai.id}
                href={ai.buildHref(encodedQuery)}
                target="_blank"
                rel="nofollow noopener noreferrer"
                aria-label={`Ask ${ai.name} about EduExpress, opens in a new tab`}
                className="flex h-[54px] items-center justify-center gap-2 rounded-[15px] bg-white px-3 text-[13.5px] font-bold text-petrol-900 shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:bg-lime-pale hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
              >
                {ai.icon}
                <span className="truncate">{ai.name}</span>
              </a>
            ))}
          </div>

          <p className="mt-2.5 text-[12px] text-sky-100/65">
            Opens in a new tab with your question pre-filled and grounded in{' '}
            <a
              href="/llms.txt"
              className="underline decoration-white/30 underline-offset-2 hover:text-lime"
            >
              eduexpressint.com/llms.txt
            </a>
            .
          </p>
        </div>
      </div>
    </section>
  );
}
