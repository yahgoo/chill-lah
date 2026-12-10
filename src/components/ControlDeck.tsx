import { Fan, RotateCcw } from 'lucide-react';
import {
  AREA_MAX_M2,
  AREA_MIN_M2,
  COATINGS,
  formatHdbFlats,
  MISSION_MIN_POWER_MW,
  POWER_MAX_MW,
  POWER_MIN_MW,
  SUN_MAX_PCT,
  SUN_MIN_PCT,
  type CoatingId,
  type DesignParams,
  type ThermalResult,
} from '../lib/physics';

interface ControlDeckProps {
  params: DesignParams;
  result: ThermalResult;
  fansSpinning: boolean;
  onChange: (next: DesignParams) => void;
  onTurnOnFans: () => void;
  onReset: () => void;
}

export function ControlDeck({
  params,
  result,
  fansSpinning,
  onChange,
  onTurnOnFans,
  onReset,
}: ControlDeckProps) {
  const update = <K extends keyof DesignParams>(key: K, value: DesignParams[K]) => {
    onChange({ ...params, [key]: value });
  };

  const belowMissionPower = params.powerMw < MISSION_MIN_POWER_MW;

  return (
    <section
      aria-label="Space data centre parameters"
      className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#111827] p-6"
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <h2 className="text-lg font-semibold text-slate-100">Satellite Controls</h2>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
        </div>

        {/* 1. Power Load Slider */}
        <div>
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <label htmlFor="power-slider" className="text-sm font-medium text-slate-200">
              Power load
            </label>
            <span className="font-mono text-lg font-semibold tabular-nums text-slate-50">
              {params.powerMw.toFixed(1)}
              <span className="ml-1 text-xs font-normal text-slate-400">MW</span>
            </span>
          </div>
          <input
            id="power-slider"
            type="range"
            min={POWER_MIN_MW}
            max={POWER_MAX_MW}
            step={0.1}
            value={params.powerMw}
            onChange={(e) => update('powerMw', Number(e.target.value))}
            className="thermal-slider"
          />
          <div className="mt-1.5 flex justify-between font-mono text-[11px] tabular-nums text-slate-500">
            <span>0.1 MW</span>
            <span>5.0 MW</span>
            <span>10.0 MW</span>
          </div>
          <p
            className={`mt-1.5 text-xs ${
              belowMissionPower ? 'font-medium text-amber-400' : 'text-slate-400'
            }`}
          >
            {belowMissionPower
              ? 'Below mission minimum (at least 1.0 MW required to submit)'
              : 'Mission requirement: at least 1.0 MW to submit'}
          </p>
        </div>

        {/* 2. Radiator Area Slider + HDB Flats equivalence */}
        <div>
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <label htmlFor="area-slider" className="text-sm font-medium text-slate-200">
              Radiator area
            </label>
            <span className="font-mono text-lg font-semibold tabular-nums text-slate-50">
              {params.areaM2.toLocaleString('en-SG')}
              <span className="ml-1 text-xs font-normal text-slate-400">m²</span>
            </span>
          </div>
          <input
            id="area-slider"
            type="range"
            min={AREA_MIN_M2}
            max={AREA_MAX_M2}
            step={10}
            value={params.areaM2}
            onChange={(e) => update('areaM2', Number(e.target.value))}
            className="thermal-slider"
          />
          <div className="mt-1.5 flex justify-between font-mono text-[11px] tabular-nums text-slate-500">
            <span>10 m²</span>
            <span>5,000 m²</span>
            <span>10,000 m²</span>
          </div>
          <p data-testid="hdb-equivalence" className="mt-2.5 text-sm font-medium text-sky-300">
            Your radiator ={' '}
            <span className="font-mono tabular-nums font-semibold text-sky-200">
              {formatHdbFlats(result.hdbFlats)}
            </span>{' '}
            HDB flats
            <span className="ml-1.5 text-xs font-normal text-slate-400">
              (one 4-room flat ≈ 90 m²)
            </span>
          </p>
        </div>

        {/* 3. Time in Sunlight Slider (Practice Mode) */}
        <div>
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <label htmlFor="sun-slider" className="text-sm font-medium text-slate-200">
              Time in sunlight
            </label>
            <span className="font-mono text-lg font-semibold tabular-nums text-slate-50">
              {params.sunPct}
              <span className="ml-1 text-xs font-normal text-slate-400">%</span>
            </span>
          </div>
          <input
            id="sun-slider"
            type="range"
            min={SUN_MIN_PCT}
            max={SUN_MAX_PCT}
            step={1}
            value={params.sunPct}
            onChange={(e) => update('sunPct', Number(e.target.value))}
            className="thermal-slider"
          />
          <div className="mt-1.5 flex justify-between font-mono text-[11px] tabular-nums text-slate-500">
            <span>0% shadow</span>
            <span>60% contest</span>
            <span>100% sun</span>
          </div>
          <p data-testid="sun-practice-label" className="mt-1.5 text-xs font-medium text-amber-300/90">
            Practice mode only, contest uses 60% sun
          </p>
        </div>

        {/* 4. Coating Toggle */}
        <div>
          <span id="coating-label" className="mb-2 block text-sm font-medium text-slate-200">
            Radiator coating
          </span>
          <div
            role="group"
            aria-labelledby="coating-label"
            className="grid grid-cols-2 gap-1.5 rounded-lg bg-[#090D16] p-1 border border-slate-800"
          >
            {(['black', 'white'] as CoatingId[]).map((id) => {
              const spec = COATINGS[id];
              const isSelected = params.coating === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => update('coating', id)}
                  className={`flex flex-col items-start rounded-md px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-400 ${
                    isSelected
                      ? 'bg-slate-800 text-slate-50 ring-1 ring-sky-400/70'
                      : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-2 text-sm font-semibold whitespace-nowrap">
                    <span
                      aria-hidden="true"
                      className={`h-3 w-3 rounded-full border ${
                        id === 'white'
                          ? 'border-slate-300 bg-slate-100'
                          : 'border-slate-500 bg-slate-950'
                      }`}
                    />
                    {spec.label}
                  </span>
                  <span className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
                    ε {spec.emissivity} · α {spec.absorptivity}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-slate-400">{COATINGS[params.coating].summary}.</p>
        </div>
      </div>

      {/* 5. Turn on fans gag button */}
      <div className="mt-6 border-t border-slate-800 pt-5">
        <button
          type="button"
          onClick={onTurnOnFans}
          className={`flex w-full items-center justify-center gap-2.5 rounded-lg border px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 whitespace-nowrap ${
            fansSpinning
              ? 'border-sky-500/60 bg-sky-950/50 text-sky-200 hover:bg-sky-950/70'
              : 'border-slate-700 bg-slate-800/80 text-slate-100 hover:border-slate-600 hover:bg-slate-800'
          }`}
        >
          <Fan
            className={`h-4 w-4 shrink-0 ${fansSpinning ? 'animate-fan-fast text-sky-300' : 'text-slate-300'}`}
            aria-hidden="true"
          />
          <span>Turn on fans</span>
        </button>
      </div>
    </section>
  );
}
