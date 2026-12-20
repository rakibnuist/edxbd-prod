import React from 'react';

interface GlassCardProps {
    children: React.ReactNode;
    className?: string;
}

const GlassCard = ({ children, className = "" }: GlassCardProps) => {
    return (
        <div className={`relative backdrop-blur-3xl bg-white/40 border border-white/40 shadow-[0_8px_32px_0_rgba(18,67,107,0.07)] rounded-[2.5rem] overflow-hidden ${className}`}>
            {/* Refractive Highlight Edge (Top/Left) */}
            <div className="absolute inset-0 rounded-[2.5rem] border border-white/50 pointer-events-none z-20 mix-blend-overlay"></div>

            {/* Inner Glow */}
            <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-white/40 to-transparent opacity-50 pointer-events-none z-10"></div>

            {/* Inline SVG noise texture — zero external network dependency (China-safe) */}
            <div
                aria-hidden="true"
                className="absolute inset-0 opacity-[0.03] pointer-events-none mix-blend-overlay z-0"
                style={{
                    backgroundImage:
                        "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
                }}
            />

            <div className="relative z-30 h-full">
                {children}
            </div>
        </div>
    );
};

export default GlassCard;
