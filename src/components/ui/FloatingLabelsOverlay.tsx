import React, { useState } from 'react';
import { ProjectedLabel } from '../scene/FloatingLabelsTracker';

interface FloatingLabelsOverlayProps {
  labels: ProjectedLabel[];
}

// result colours for the spotlight card (text only, no dots)
const BADGE_COLORS: Record<string, string> = {
  'Runner-up': '#E8EEF6',
  '2nd Runner-up': '#F2B27A',
  'Internal finals': '#93C5FD',
  Pitched: '#5EEAD4',
  Participant: '#F7D9C4',
};

export const FloatingLabelsOverlay: React.FC<FloatingLabelsOverlayProps> = ({ labels }) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  if (!labels || labels.length === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden select-none">
      {/* SVG Leader Lines Layer */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none">
        {labels.map((lbl) => {
          if (!lbl.visible || !lbl.displaced || lbl.spotlight) return null;
          return (
            <g key={`leader-${lbl.id}`}>
              <line
                x1={lbl.anchorX}
                y1={lbl.anchorY}
                x2={lbl.targetX}
                y2={lbl.targetY}
                stroke="#0F4C5C"
                strokeWidth={1.2}
                strokeDasharray="3,3"
                opacity={0.8}
              />
            </g>
          );
        })}
      </svg>

      {/* Floating Labels in handcrafted sticker aesthetic */}
      {labels.map((lbl, idx) => {
        if (!lbl.visible) return null;
        const isHovered = hoveredId === lbl.id;

        if (lbl.spotlight) {
          const accent = BADGE_COLORS[lbl.badge ?? ''] ?? '#F7D9C4';
          return (
            <div
              key={lbl.id}
              style={{ transform: `translate3d(${lbl.x}px, ${lbl.y}px, 0)`, transition: 'transform 0.35s cubic-bezier(.22,1,.36,1)' }}
              className="pointer-events-auto absolute top-0 left-0 cursor-pointer"
              onClick={(e) => { e.stopPropagation(); lbl.onClick(); }}
            >
              <div key={lbl.id} className="spot-card">
                <span className="spot-name">{lbl.name}</span>
                <span className="spot-meta">
                  {lbl.badge && <span style={{ color: accent }}>{lbl.badge}</span>}
                  <span className="spot-open">tap to open</span>
                </span>
                <span className="spot-tail" />
              </div>
            </div>
          );
        }

        return (
          <div
            key={lbl.id}
            style={{
              transform: `translate3d(${lbl.x}px, ${lbl.y}px, 0)`,
            }}
            className="pointer-events-auto absolute top-0 left-0 cursor-pointer"
            onClick={(e) => {
              e.stopPropagation();
              lbl.onClick();
            }}
            onMouseEnter={() => setHoveredId(lbl.id)}
            onMouseLeave={() => setHoveredId(null)}
          >
            <div
              style={{ animationDelay: `${idx * 70}ms` }}
              className={`label-pop flex items-center gap-1.5 whitespace-nowrap rounded-lg transition-all duration-120 text-[11px] sm:text-xs font-bold px-2.5 py-1 font-sans ${
                isHovered
                  ? 'bg-white text-[#0F4C5C] border border-white shadow-[0_12px_24px_-12px_rgba(15,76,92,0.6)] -translate-y-0.5 z-50'
                  : 'bg-[#EEFBF8]/85 text-[#0F4C5C] border border-white backdrop-blur-md shadow-[0_10px_22px_-12px_rgba(15,76,92,0.55)]'
              }`}
            >
              <span className="tracking-tight font-bold">
                {isHovered ? lbl.name : lbl.shortName}
              </span>
              {isHovered && lbl.badge && (
                <span className="text-[10px] text-[#F2765D] font-bold pl-1.5 border-l border-[#BDE8E2]">
                  {lbl.badge}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
