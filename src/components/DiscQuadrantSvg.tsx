import React from 'react';
import { DISC_PROFILES } from '../data/discSpinData';
import { DiscKey } from '../types';

interface DiscQuadrantSvgProps {
  selectedProfile: DiscKey;
  onSelectProfile?: (profile: DiscKey) => void;
  isDark: boolean;
  markerPoint?: { x: number; y: number } | null;
}

const QUADRANTS: Array<{
  key: DiscKey;
  x: number;
  y: number;
  cx: number;
  cy: number;
}> = [
  { key: 'D', x: 118, y: 52, cx: 214, cy: 114 },
  { key: 'I', x: 350, y: 52, cx: 446, cy: 114 },
  { key: 'C', x: 118, y: 212, cx: 214, cy: 274 },
  { key: 'S', x: 350, y: 212, cx: 446, cy: 274 },
];

export const DiscQuadrantSvg: React.FC<DiscQuadrantSvgProps> = ({
  selectedProfile,
  onSelectProfile,
  isDark,
  markerPoint,
}) => {
  const axisColor = isDark ? '#94A3B8' : '#475569';
  const labelMuted = isDark ? '#9CA3AF' : '#64748B';
  const titleColor = isDark ? '#F1F5F9' : '#111318';

  const handleKeyDown = (e: React.KeyboardEvent, key: DiscKey) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelectProfile?.(key);
      return;
    }
    const navMap: Record<DiscKey, Partial<Record<string, DiscKey>>> = {
      D: { ArrowRight: 'I', ArrowDown: 'C' },
      I: { ArrowLeft: 'D', ArrowDown: 'S' },
      C: { ArrowRight: 'S', ArrowUp: 'D' },
      S: { ArrowLeft: 'C', ArrowUp: 'I' },
    };
    const next = navMap[key][e.key];
    if (next) {
      e.preventDefault();
      onSelectProfile?.(next);
    }
  };

  // Map normalized markerPoint (-1..+1) onto SVG quadrant coordinates
  const markerCoords = markerPoint
    ? {
        cx: 330 + Math.max(-1, Math.min(1, markerPoint.x)) * 180,
        cy: 194 + Math.max(-1, Math.min(1, markerPoint.y)) * 124,
      }
    : null;

  return (
    <div className="w-full overflow-hidden">
      <svg
        viewBox="0 0 660 392"
        role="group"
        aria-label="Diagrama de quadrantes DISC com eixos Ativo versus Reflexivo e Tarefas versus Pessoas"
        className="mx-auto block h-auto w-full max-w-[640px] select-none"
      >
        <defs>
          <marker
            id="disc-caret-end"
            viewBox="0 0 10 10"
            refX="7.5"
            refY="5"
            markerUnits="userSpaceOnUse"
            markerWidth="9"
            markerHeight="9"
            orient="auto"
          >
            <path
              d="M 3 1.5 L 7.5 5 L 3 8.5"
              fill="none"
              stroke={axisColor}
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </marker>
          <marker
            id="disc-caret-start"
            viewBox="0 0 10 10"
            refX="2.5"
            refY="5"
            markerUnits="userSpaceOnUse"
            markerWidth="9"
            markerHeight="9"
            orient="auto"
          >
            <path
              d="M 7 1.5 L 2.5 5 L 7 8.5"
              fill="none"
              stroke={axisColor}
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </marker>
        </defs>

        {/* Crosshair Axes */}
        <line
          x1="330"
          y1="38"
          x2="330"
          y2="350"
          stroke={axisColor}
          strokeWidth="1.15"
          strokeOpacity="0.65"
          markerStart="url(#disc-caret-start)"
          markerEnd="url(#disc-caret-end)"
          pointerEvents="none"
        />
        <line
          x1="102"
          y1="194"
          x2="558"
          y2="194"
          stroke={axisColor}
          strokeWidth="1.15"
          strokeOpacity="0.65"
          markerStart="url(#disc-caret-start)"
          markerEnd="url(#disc-caret-end)"
          pointerEvents="none"
        />

        {/* Axis Labels */}
        <text
          x="330"
          y="22"
          textAnchor="middle"
          fontFamily="var(--font-mono)"
          fontSize="11.5"
          fontWeight="500"
          letterSpacing="0.14em"
          fill={labelMuted}
        >
          ATIVO
        </text>
        <text
          x="330"
          y="376"
          textAnchor="middle"
          fontFamily="var(--font-mono)"
          fontSize="11.5"
          fontWeight="500"
          letterSpacing="0.14em"
          fill={labelMuted}
        >
          REFLEXIVO
        </text>
        <text
          x="90"
          y="198"
          textAnchor="end"
          fontFamily="var(--font-mono)"
          fontSize="11.5"
          fontWeight="500"
          letterSpacing="0.14em"
          fill={labelMuted}
        >
          TAREFAS
        </text>
        <text
          x="570"
          y="198"
          textAnchor="start"
          fontFamily="var(--font-mono)"
          fontSize="11.5"
          fontWeight="500"
          letterSpacing="0.14em"
          fill={labelMuted}
        >
          PESSOAS
        </text>

        {/* Quadrants */}
        {QUADRANTS.map(({ key, x, y, cx }) => {
          const profile = DISC_PROFILES[key];
          const isActive = selectedProfile === key;
          const accent = isDark ? profile.colors.hexDark : profile.colors.hexLight;

          return (
            <g
              key={key}
              role="button"
              tabIndex={0}
              aria-pressed={isActive}
              aria-label={`Perfil ${profile.nomeCompleto} (${profile.eixo})`}
              onClick={() => onSelectProfile?.(key)}
              onKeyDown={(e) => handleKeyDown(e, key)}
              className="cursor-pointer outline-none group"
            >
              <rect
                x={x}
                y={y}
                width="192"
                height="124"
                rx="20"
                fill={accent}
                fillOpacity={isActive ? (isDark ? 0.2 : 0.14) : isDark ? 0.06 : 0.045}
                stroke={accent}
                strokeOpacity={isActive ? 0.95 : isDark ? 0.35 : 0.28}
                strokeWidth={isActive ? 2 : 1.15}
                style={{ transition: 'fill-opacity 180ms ease, stroke-opacity 180ms ease' }}
              />
              <text
                x={cx}
                y={y + 44}
                textAnchor="middle"
                fontFamily="var(--font-sans)"
                fontSize="24"
                fontWeight="700"
                fill={accent}
              >
                {profile.letra}
              </text>
              <text
                x={cx}
                y={y + 72}
                textAnchor="middle"
                fontFamily="var(--font-sans)"
                fontSize="15"
                fontWeight="600"
                fill={titleColor}
              >
                {profile.nomeCurto}
              </text>
              <text
                x={cx}
                y={y + 95}
                textAnchor="middle"
                fontFamily="var(--font-mono)"
                fontSize="11.5"
                fontStyle="italic"
                fill={labelMuted}
              >
                {profile.eixoCurto}
              </text>
            </g>
          );
        })}

        {/* Optional Live Prospect Coordinate Plotter (used in Diagnostic view) */}
        {markerCoords && (
          <g pointerEvents="none" style={{ transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)' }}>
            <circle
              cx={markerCoords.cx}
              cy={markerCoords.cy}
              r="14"
              fill={isDark ? '#F8FAFC' : '#111318'}
              fillOpacity="0.12"
            />
            <circle
              cx={markerCoords.cx}
              cy={markerCoords.cy}
              r="6"
              fill={isDark ? '#F8FAFC' : '#111318'}
              stroke={isDark ? '#0D0F13' : '#FFFFFF'}
              strokeWidth="2.2"
            />
          </g>
        )}
      </svg>
    </div>
  );
};
