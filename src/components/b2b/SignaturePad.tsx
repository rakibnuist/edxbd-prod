'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Eraser, PenTool, Type } from 'lucide-react';

interface SignaturePadProps {
  signerName: string;
  onChange: (pngDataUrl: string | null) => void;
  initialMode?: 'draw' | 'type';
}

export function SignaturePad({
  signerName,
  onChange,
  initialMode = 'draw',
}: SignaturePadProps) {
  const [mode, setMode] = useState<'draw' | 'type'>(initialMode);
  const [hasStroke, setHasStroke] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(280, Math.round(rect.width || 480));
    const height = 136;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#071c2e';
    ctx.lineWidth = 2.4;
  }, []);

  useEffect(() => {
    if (mode === 'draw') {
      setupCanvas();
    }
  }, [mode, setupCanvas]);

  // Generate clean PNG from typed signature when in type mode
  useEffect(() => {
    if (mode !== 'type') return;
    const clean = signerName.trim();
    if (!clean) {
      onChange(null);
      return;
    }
    const offscreen = document.createElement('canvas');
    offscreen.width = 520;
    offscreen.height = 140;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, offscreen.width, offscreen.height);
    ctx.fillStyle = '#071c2e';
    ctx.font = 'italic 600 42px Georgia, "Times New Roman", serif';
    ctx.textBaseline = 'middle';
    const maxW = offscreen.width - 36;
    let fontSize = 42;
    while (ctx.measureText(clean).width > maxW && fontSize > 20) {
      fontSize -= 2;
      ctx.font = `italic 600 ${fontSize}px Georgia, "Times New Roman", serif`;
    }
    ctx.fillText(clean, 18, 72);
    // Subtle flourish underline
    ctx.strokeStyle = 'rgba(11, 43, 69, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(18, 102);
    ctx.lineTo(Math.min(offscreen.width - 20, 28 + ctx.measureText(clean).width), 99);
    ctx.stroke();
    onChange(offscreen.toDataURL('image/png'));
  }, [mode, signerName, onChange]);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode !== 'draw') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getPoint(e);
    lastPointRef.current = pt;
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 1.1, 0, Math.PI * 2);
      ctx.fillStyle = '#071c2e';
      ctx.fill();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || mode !== 'draw') return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx || !lastPointRef.current) return;
    const pt = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPointRef.current = pt;
    if (!hasStroke) setHasStroke(true);
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPointRef.current = null;
    if (canvasRef.current && hasStroke) {
      onChange(canvasRef.current.toDataURL('image/png'));
    } else if (canvasRef.current) {
      setHasStroke(true);
      onChange(canvasRef.current.toDataURL('image/png'));
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasStroke(false);
    onChange(null);
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setMode('draw');
              setHasStroke(false);
              onChange(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
              mode === 'draw'
                ? 'bg-petrol-800 text-white shadow-2xs'
                : 'text-slate-600 hover:text-petrol-900'
            }`}
          >
            <PenTool size={13} aria-hidden="true" /> Draw signature
          </button>
          <button
            type="button"
            onClick={() => setMode('type')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
              mode === 'type'
                ? 'bg-petrol-800 text-white shadow-2xs'
                : 'text-slate-600 hover:text-petrol-900'
            }`}
          >
            <Type size={13} aria-hidden="true" /> Type e-signature
          </button>
        </div>

        {mode === 'draw' ? (
          <button
            type="button"
            onClick={clearCanvas}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11.5px] font-bold text-slate-600 hover:border-petrol-600 hover:text-petrol-900"
          >
            <Eraser size={12} aria-hidden="true" /> Clear
          </button>
        ) : (
          <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-emerald-700">
            <Check size={13} aria-hidden="true" /> Auto-rendered from your legal name
          </span>
        )}
      </div>

      {mode === 'draw' ? (
        <div className="relative mt-2.5 overflow-hidden rounded-xl border border-dashed border-slate-300 bg-white">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="block h-[136px] w-full cursor-crosshair touch-none"
          />
          {!hasStroke && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-xs font-semibold text-slate-400">
                Draw your handwritten signature here (mouse, trackpad, or finger)
              </span>
              <span className="mt-1 h-px w-48 bg-slate-200" />
            </div>
          )}
        </div>
      ) : (
        <div className="mt-2.5 flex min-h-[112px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-4 py-5 text-center">
          {signerName.trim() ? (
            <>
              <span
                className="text-3xl font-semibold italic text-petrol-900"
                style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
              >
                {signerName}
              </span>
              <span className="mt-2 h-px w-52 bg-slate-300" />
              <span className="mt-1 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                Electronic Legal Signature Preview
              </span>
            </>
          ) : (
            <span className="text-xs font-medium text-slate-400">
              Type your full legal name above to generate your e-signature preview
            </span>
          )}
        </div>
      )}
    </div>
  );
}
