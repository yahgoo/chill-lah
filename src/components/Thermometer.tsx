import { Flame, CheckCircle2, AlertTriangle } from 'lucide-react';
import { getThermometerPercent, type ThermalResult } from '../lib/physics';

interface ThermometerProps {
  result: ThermalResult;
}

const BAND_STYLES = {
  green: {
    fill: '#10b981',
    fillTop: '#34d399',
    text: 'text-emerald-400',
    border: 'border-emerald-500/40',
    bg: 'bg-emerald-950/35',
    caption: 'Under 60 °C — servers survive',
  },
  amber: {
    fill: '#f59e0b',
    fillTop: '#fbbf24',
    text: 'text-amber-400',
    border: 'border-amber-500/40',
    bg: 'bg-amber-950/35',
    caption: 'Above 60 °C — thermal throttling',
  },
  red: {
    fill: '#ef4444',
    fillTop: '#f87171',
    text: 'text-red-400',
    border: 'border-red-500/40',
    bg: 'bg-red-950/40',
    caption: 'Approaching hardware failure',
  },
  melted: {
    fill: '#dc2626',
    fillTop: '#fb7185',
    text: 'text-red-400',
    border: 'border-red-500/70',
    bg: 'bg-red-950/60',
    caption: 'Above 100 °C — silicon cooked',
  },
} as const;

const SCALE_TICKS = [
  { temp: 150, label: '150°' },
  { temp: 100, label: '100° MELT', accent: 'melt' as const },
  { temp: 60, label: '60° LIMIT', accent: 'limit' as const },
  { temp: 0, label: '0°' },
  { temp: -50, label: '-50°' },
];

export function Thermometer({ result }: ThermometerProps) {
  const style = BAND_STYLES[result.band];
  const fillPct = getThermometerPercent(result.tempC);

  // SVG vertical tube geometry: y=28 (top = 160°C) to y=268 (bottom = -80°C), span = 240px
  const tubeTop = 28;
  const tubeBottom = 268;
  const tubeHeight = tubeBottom - tubeTop;
  const fillHeight = (fillPct / 100) * tubeHeight;
  const fillY = tubeBottom - fillHeight;

  const yForTemp = (temp: number) => {
    const pct = getThermometerPercent(temp);
    return tubeBottom - (pct / 100) * tubeHeight;
  };

  return (
    <div
      data-testid="thermometer"
      data-band={result.band}
      data-temp-c={result.tempC.toFixed(1)}
      className={`flex flex-col items-center justify-between rounded-xl border ${style.border} ${style.bg} px-5 py-5`}
    >
      {/* Top Status Readout */}
      <div className="w-full text-center">
        <div className={`inline-flex items-center gap-1.5 text-sm font-semibold ${style.text}`}>
          {result.band === 'green' && <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />}
          {(result.band === 'amber' || result.band === 'red') && (
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          {result.band === 'melted' && <Flame className="h-4 w-4 shrink-0" aria-hidden="true" />}
          <span
            data-testid="thermal-status"
            className={result.isMelted ? 'font-display text-xl tracking-wide font-bold' : ''}
          >
            {result.statusLabel}
          </span>
        </div>

        <div className="mt-1.5 flex items-baseline justify-center font-mono tabular-nums">
          <span
            data-testid="equilibrium-temp"
            className={`text-4xl font-semibold tracking-tight ${
              result.isMelted ? 'text-red-300' : 'text-slate-50'
            }`}
          >
            {result.tempC.toFixed(1)}
          </span>
          <span className="ml-1 text-base font-medium text-slate-400">°C</span>
        </div>

        <p className="mt-1 text-xs text-slate-400">{style.caption}</p>
      </div>

      {/* Big Vertical Thermometer SVG */}
      <div className="my-3 flex items-center justify-center">
        <svg
          viewBox="0 0 176 340"
          className="h-[310px] w-[170px] select-none"
          role="img"
          aria-label={`Equilibrium radiator thermometer at ${result.tempC.toFixed(1)} degrees Celsius, status ${result.statusLabel}`}
        >
          <defs>
            <linearGradient id="thermometer-liquid" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor={style.fill} />
              <stop offset="100%" stopColor={style.fillTop} />
            </linearGradient>
            <clipPath id="tube-clip">
              <rect x="44" y={tubeTop} width="24" height={tubeHeight + 24} rx="12" />
            </clipPath>
          </defs>

          {/* Scale zones on left edge of tube */}
          <rect
            x="33"
            y={yForTemp(60)}
            width="4"
            height={tubeBottom - yForTemp(60)}
            rx="2"
            fill="#10b981"
            opacity="0.6"
          />
          <rect
            x="33"
            y={yForTemp(80)}
            width="4"
            height={yForTemp(60) - yForTemp(80)}
            fill="#f59e0b"
            opacity="0.7"
          />
          <rect
            x="33"
            y={yForTemp(100)}
            width="4"
            height={yForTemp(80) - yForTemp(100)}
            fill="#ef4444"
            opacity="0.8"
          />
          <rect
            x="33"
            y={tubeTop}
            width="4"
            height={yForTemp(100) - tubeTop}
            rx="2"
            fill="#dc2626"
            opacity="0.95"
          />

          {/* Outer glass housing */}
          <rect
            x="40"
            y="22"
            width="32"
            height={tubeHeight + 34}
            rx="16"
            fill="#0b1220"
            stroke={result.isMelted ? '#ef4444' : '#334155'}
            strokeWidth="2"
          />

          {/* Liquid column inside tube */}
          <g clipPath="url(#tube-clip)">
            <rect
              x="44"
              y={fillY}
              width="24"
              height={tubeBottom - fillY + 26}
              fill="url(#thermometer-liquid)"
            />
            {/* Glass specular highlight */}
            <rect x="48" y={tubeTop} width="4" height={tubeHeight} rx="2" fill="#ffffff" opacity="0.14" />
          </g>

          {/* Melted drips & crack lines above 100°C */}
          {result.isMelted && (
            <g>
              <path
                d="M42 28 C42 13, 70 13, 70 28 L73 46 C73 54, 66 55, 66 46 L66 36 L58 36 L58 60 C58 68, 51 68, 51 60 L51 36 L42 36 Z"
                fill="#dc2626"
                opacity="0.92"
              />
              <path
                d="M44 102 L53 110 L47 118 M68 82 L60 91 L66 98"
                stroke="#fca5a5"
                strokeWidth="1.5"
                fill="none"
                strokeLinecap="round"
              />
            </g>
          )}

          {/* Bulb base — always synchronized with liquid column */}
          <circle
            cx="56"
            cy="296"
            r="30"
            fill="#0b1220"
            stroke={result.isMelted ? '#ef4444' : '#334155'}
            strokeWidth="2.5"
          />
          <circle cx="56" cy="296" r="23" fill={style.fill} />
          <circle cx="48" cy="288" r="6" fill="#ffffff" opacity="0.26" />

          {/* Calibrated scale ticks and survival / melt markers */}
          {SCALE_TICKS.map((tick) => {
            const y = yForTemp(tick.temp);
            const isLimit = tick.accent === 'limit';
            const isMelt = tick.accent === 'melt';
            return (
              <g key={tick.temp}>
                <line
                  x1={isLimit || isMelt ? 72 : 76}
                  y1={y}
                  x2={isLimit || isMelt ? 90 : 84}
                  y2={y}
                  stroke={isMelt ? '#f87171' : isLimit ? '#34d399' : '#64748b'}
                  strokeWidth={isLimit || isMelt ? 2 : 1.25}
                />
                <text
                  x="95"
                  y={y + 4}
                  fill={isMelt ? '#fca5a5' : isLimit ? '#6ee7b7' : '#94a3b8'}
                  fontSize={isLimit || isMelt ? '11' : '10.5'}
                  fontWeight={isLimit || isMelt ? '600' : '500'}
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {tick.label}
                </text>
              </g>
            );
          })}

          {/* Live pointer triangle aligned to liquid meniscus */}
          <polygon
            points={`29,${Math.max(tubeTop, Math.min(tubeBottom, fillY))} 19,${
              Math.max(tubeTop, Math.min(tubeBottom, fillY)) - 5
            } 19,${Math.max(tubeTop, Math.min(tubeBottom, fillY)) + 5}`}
            fill={style.fillTop}
          />
        </svg>
      </div>

      {/* Bottom Kelvin + Survival Margin */}
      <div className="w-full border-t border-slate-800/80 pt-3 text-center font-mono text-xs tabular-nums text-slate-400">
        <span>{result.tempK.toFixed(1)} K</span>
        <span className="mx-2 text-slate-600" aria-hidden="true">
          ·
        </span>
        <span className={result.survived ? 'text-emerald-400' : 'text-red-400'}>
          {result.survived
            ? `${(60 - result.tempC).toFixed(1)} °C margin`
            : `+${(result.tempC - 60).toFixed(1)} °C over`}
        </span>
      </div>
    </div>
  );
}
