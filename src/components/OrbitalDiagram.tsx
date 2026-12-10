import { COATINGS, type DesignParams, type ThermalResult } from '../lib/physics';

interface OrbitalDiagramProps {
  params: DesignParams;
  result: ThermalResult;
  fansSpinning: boolean;
}

export function OrbitalDiagram({ params, result, fansSpinning }: OrbitalDiagramProps) {
  const coatingSpec = COATINGS[params.coating];
  // Scale wing length smoothly using square root so 10 m² vs 2,000 m² vs 10,000 m² reads clearly
  const wingNorm = (Math.sqrt(params.areaM2) - Math.sqrt(10)) / (Math.sqrt(10000) - Math.sqrt(10));
  const wingLength = Math.round(48 + wingNorm * 136); // 48px to 184px per side

  const sunOpacity = Math.max(0, Math.min(1, params.sunPct / 100));
  const isWhite = params.coating === 'white';

  // Infrared emission wave color and opacity respond to temperature
  const irColor =
    result.band === 'green'
      ? '#38bdf8'
      : result.band === 'amber'
        ? '#f59e0b'
        : '#f87171';
  const irOpacity = Math.max(0.28, Math.min(0.95, (result.tempK - 180) / 240));

  const coreAccent =
    result.band === 'green'
      ? '#10b981'
      : result.band === 'amber'
        ? '#f59e0b'
        : '#ef4444';

  const centerX = 280;
  const centerY = 152;
  const coreHalfW = 42;
  const leftWingX = centerX - coreHalfW - wingLength;
  const rightWingX = centerX + coreHalfW;

  // Number of grid ribs along each radiator wing
  const panelDivisions = Math.max(2, Math.round(wingLength / 26));

  return (
    <div
      className="relative flex flex-1 flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#070B14]"
      data-testid="orbital-diagram"
      data-fans-active={fansSpinning ? 'true' : 'false'}
    >
      {/* Subtle top-left / top-right inline legend without pills */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 px-4 py-2.5 text-xs text-slate-400">
        <span className="font-medium text-slate-300">Low Earth Orbit · Vacuum (0 atm)</span>
        <div className="flex items-center gap-3 font-mono tabular-nums">
          <span>
            {coatingSpec.label} (ε {coatingSpec.emissivity} / α {coatingSpec.absorptivity})
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span>{params.sunPct}% sun</span>
        </div>
      </div>

      <svg
        viewBox="0 0 560 322"
        className="block h-full w-full flex-1 select-none"
        role="img"
        aria-label={`Orbital data centre diagram with ${params.areaM2} square metre ${coatingSpec.label} radiator panels at ${params.sunPct}% sunlight`}
      >
        <defs>
          <radialGradient id="sun-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fde68a" stopOpacity={0.55 * sunOpacity} />
            <stop offset="55%" stopColor="#f59e0b" stopOpacity={0.14 * sunOpacity} />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="earth-horizon" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e3a5f" stopOpacity="0.55" />
            <stop offset="35%" stopColor="#0f172a" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#070b14" stopOpacity="1" />
          </linearGradient>
        </defs>

        {/* Subtle starfield */}
        {[
          [34, 32, 1.1],
          [88, 66, 0.9],
          [148, 28, 1.2],
          [224, 48, 0.8],
          [320, 24, 1.0],
          [390, 56, 1.1],
          [448, 26, 0.9],
          [518, 86, 1.0],
          [64, 212, 0.9],
          [494, 218, 1.2],
          [184, 244, 0.8],
          [382, 248, 0.9],
        ].map(([cx, cy, r], i) => (
          <circle key={i} cx={cx} cy={cy} r={r} fill="#cbd5e1" opacity="0.4" />
        ))}

        {/* Earth limb curve at bottom */}
        <ellipse cx="280" cy="382" rx="350" ry="96" fill="url(#earth-horizon)" stroke="#1e293b" strokeWidth="1" />
        <text
          x="280"
          y="309"
          textAnchor="middle"
          fill="#64748b"
          fontSize="10"
          fontFamily="IBM Plex Mono, monospace"
        >
          {params.sunPct === 0 ? 'EARTH ECLIPSE SHADOW' : 'ORBITAL HORIZON'}
        </text>

        {/* Sun & Solar Flux Rays (top-right) */}
        <g opacity={0.15 + 0.85 * sunOpacity}>
          <circle cx="512" cy="36" r="56" fill="url(#sun-glow)" />
          <circle
            cx="512"
            cy="36"
            r="14"
            fill={params.sunPct === 0 ? '#334155' : '#fbbf24'}
            stroke={params.sunPct === 0 ? '#475569' : '#fef3c7'}
            strokeWidth="1.5"
          />
          {params.sunPct > 0 && (
            <g stroke="#fbbf24" strokeDasharray="5 5" strokeWidth="1.25" opacity={0.25 + 0.5 * sunOpacity}>
              <line x1="494" y1="48" x2={rightWingX + wingLength * 0.65} y2={centerY - 26} />
              <line x1="492" y1="42" x2={centerX + 20} y2={centerY - 34} />
              <line x1="496" y1="56" x2={leftWingX + wingLength * 0.45} y2={centerY - 26} />
            </g>
          )}
          <text
            x="488"
            y="24"
            textAnchor="end"
            fill={params.sunPct === 0 ? '#64748b' : '#fcd34d'}
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
          >
            {params.sunPct === 0 ? 'SUN BLOCKED' : `1361 W/m² × ${params.sunPct}%`}
          </text>
        </g>

        {/* Infrared Radiation Arrows (BOTH faces: top & bottom) */}
        <g className="animate-heat-wave" opacity={irOpacity} stroke={irColor} fill="none" strokeWidth="1.5">
          {[-1, 1].map((side) => {
            const baseX = side === -1 ? leftWingX + wingLength * 0.5 : rightWingX + wingLength * 0.5;
            const offsets = wingLength > 95 ? [-36, 0, 36] : [-16, 16];
            return offsets.map((dx) => (
              <g key={`${side}-${dx}`}>
                {/* Top face radiation */}
                <path d={`M ${baseX + dx} ${centerY - 29} q -4 -7 0 -14 q 4 -7 0 -14`} />
                <polygon
                  points={`${baseX + dx},${centerY - 62} ${baseX + dx - 3.5},${centerY - 55} ${baseX + dx + 3.5},${centerY - 55}`}
                  fill={irColor}
                  stroke="none"
                />
                {/* Bottom face radiation */}
                <path d={`M ${baseX + dx} ${centerY + 29} q 4 7 0 14 q -4 7 0 14`} />
                <polygon
                  points={`${baseX + dx},${centerY + 62} ${baseX + dx - 3.5},${centerY + 55} ${baseX + dx + 3.5},${centerY + 55}`}
                  fill={irColor}
                  stroke="none"
                />
              </g>
            ));
          })}
        </g>

        {/* IR Radiation annotation */}
        <text
          x="18"
          y="74"
          fill={irColor}
          fontSize="10"
          fontFamily="IBM Plex Mono, monospace"
          opacity="0.9"
        >
          IR RADIATION (BOTH FACES)
        </text>
        <text
          x="18"
          y="88"
          fill="#94a3b8"
          fontSize="10"
          fontFamily="IBM Plex Mono, monospace"
        >
          P_out = {(result.radiatedOutW / 1e6).toFixed(2)} MW
        </text>

        {/* Left Radiator Wing */}
        <g>
          <rect
            x={leftWingX}
            y={centerY - 22}
            width={wingLength}
            height="44"
            rx="3"
            fill={isWhite ? '#e2e8f0' : '#181f2e'}
            stroke={isWhite ? '#94a3b8' : '#475569'}
            strokeWidth="1.5"
          />
          {Array.from({ length: panelDivisions - 1 }, (_, i) => {
            const x = leftWingX + ((i + 1) * wingLength) / panelDivisions;
            return (
              <line
                key={`l-${i}`}
                x1={x}
                y1={centerY - 21}
                x2={x}
                y2={centerY + 21}
                stroke={isWhite ? '#cbd5e1' : '#334155'}
                strokeWidth="1"
              />
            );
          })}
          <line
            x1={leftWingX}
            y1={centerY}
            x2={leftWingX + wingLength}
            y2={centerY}
            stroke={isWhite ? '#94a3b8' : '#334155'}
            strokeWidth="1"
          />
        </g>

        {/* Right Radiator Wing */}
        <g>
          <rect
            x={rightWingX}
            y={centerY - 22}
            width={wingLength}
            height="44"
            rx="3"
            fill={isWhite ? '#e2e8f0' : '#181f2e'}
            stroke={isWhite ? '#94a3b8' : '#475569'}
            strokeWidth="1.5"
          />
          {Array.from({ length: panelDivisions - 1 }, (_, i) => {
            const x = rightWingX + ((i + 1) * wingLength) / panelDivisions;
            return (
              <line
                key={`r-${i}`}
                x1={x}
                y1={centerY - 21}
                x2={x}
                y2={centerY + 21}
                stroke={isWhite ? '#cbd5e1' : '#334155'}
                strokeWidth="1"
              />
            );
          })}
          <line
            x1={rightWingX}
            y1={centerY}
            x2={rightWingX + wingLength}
            y2={centerY}
            stroke={isWhite ? '#94a3b8' : '#334155'}
            strokeWidth="1"
          />
        </g>

        {/* Central Data Centre Chassis */}
        <g>
          <rect
            x={centerX - coreHalfW}
            y={centerY - 38}
            width={coreHalfW * 2}
            height="76"
            rx="7"
            fill="#111827"
            stroke={coreAccent}
            strokeWidth="2"
          />
          {/* Server rack blades */}
          {[-20, -8, 4, 16].map((dy, idx) => (
            <g key={idx}>
              <rect
                x={centerX - 30}
                y={centerY + dy}
                width="38"
                height="8"
                rx="1.5"
                fill="#1e293b"
                stroke="#334155"
                strokeWidth="0.75"
              />
              <rect
                x={centerX - 26}
                y={centerY + dy + 2.5}
                width="8"
                height="3"
                rx="1"
                fill={coreAccent}
              />
            </g>
          ))}

          {/* Mounted Vacuum Fans (spin fast when activated, 0 cooling effect) */}
          {[-14, 14].map((dy, idx) => (
            <g key={`fan-${idx}`} transform={`translate(${centerX + 24}, ${centerY + dy})`}>
              <circle
                r="11"
                fill="#0b1220"
                stroke={fansSpinning ? '#38bdf8' : '#475569'}
                strokeWidth="1.25"
              />
              <g className={fansSpinning ? 'animate-fan-fast' : ''}>
                <path
                  d="M0,-8 C3,-7 3,-2 0,0 C-3,-2 -3,-7 0,-8 Z M8,0 C7,3 2,3 0,0 C2,-3 7,-3 8,0 Z M0,8 C-3,7 -3,2 0,0 C3,2 3,7 0,8 Z M-8,0 C-7,-3 -2,-3 0,0 C-2,3 -7,3 -8,0 Z"
                  fill={fansSpinning ? '#7dd3fc' : '#64748b'}
                />
                <circle r="2" fill="#e2e8f0" />
              </g>
            </g>
          ))}

          {/* Melted overlay stamp directly over chassis when > 100°C */}
          {result.isMelted && (
            <g>
              <rect
                x={centerX - 38}
                y={centerY - 12}
                width="76"
                height="24"
                rx="4"
                fill="#7f1d1d"
                stroke="#f87171"
                strokeWidth="1.5"
              />
              <text
                x={centerX}
                y={centerY + 4}
                textAnchor="middle"
                fill="#fecaca"
                fontSize="11"
                fontWeight="700"
                fontFamily="IBM Plex Mono, monospace"
              >
                MELTED
              </text>
            </g>
          )}
        </g>

        {/* Zero-convection note cleanly positioned below bottom IR arrows */}
        {fansSpinning && (
          <text
            x={centerX}
            y={centerY + 96}
            textAnchor="middle"
            fill="#7dd3fc"
            fontSize="10.5"
            fontWeight="500"
            fontFamily="IBM Plex Mono, monospace"
          >
            FANS AT 12,000 RPM · 0.0 W CONVECTION (VACUUM)
          </text>
        )}
      </svg>
    </div>
  );
}
