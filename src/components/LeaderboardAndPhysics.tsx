import {
  COATINGS,
  formatCoatingLabel,
  formatHdbFlats,
  formatSgd,
  HDB_4_ROOM_AREA_M2,
  SOLAR_IRRADIANCE_W_M2,
  type DesignParams,
  type DesignRecord,
  type ThermalResult,
} from '../lib/physics';

interface LeaderboardAndPhysicsProps {
  designs: DesignRecord[];
  loading: boolean;
  error: string | null;
  mode: 'supabase' | 'local';
  realtimeStatus: string;
  highlightedId: string | null;
  params: DesignParams;
  result: ThermalResult;
}

export function LeaderboardAndPhysics({
  designs,
  loading,
  error,
  mode,
  realtimeStatus,
  highlightedId,
  params,
  result,
}: LeaderboardAndPhysicsProps) {
  const spec = COATINGS[params.coating];
  const isLiveConnected = mode === 'supabase' && realtimeStatus === 'SUBSCRIBED';

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
      {/* Live Leaderboard (8 cols) */}
      <section
        id="leaderboard"
        aria-labelledby="leaderboard-heading"
        className="rounded-xl border border-slate-800 bg-[#111827] lg:col-span-8"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800 px-6 py-4">
          <div>
            <h2 id="leaderboard-heading" className="text-lg font-semibold text-slate-100">
              Cheapest Surviving Designs
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Top 10 cheapest designs under 60 °C · each nickname&apos;s single best entry · 60% contest sun
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-400">
            {isLiveConnected ? (
              <>
                <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                <span className="text-emerald-300">Live via Supabase Realtime</span>
              </>
            ) : mode === 'supabase' ? (
              <span>Connecting to Supabase…</span>
            ) : (
              <span>Local preview · set VITE_SUPABASE_URL &amp; ANON_KEY for live sync</span>
            )}
          </div>
        </div>

        {error && (
          <div role="alert" className="px-6 py-5 text-sm text-red-400">
            Could not load leaderboard: {error}
          </div>
        )}

        {!error && loading && (
          <div className="px-6 py-8 text-sm text-slate-400">Loading surviving designs…</div>
        )}

        {!error && !loading && designs.length === 0 && (
          <div className="px-6 py-8 text-sm text-slate-400">
            No surviving designs submitted yet. Tune your radiator under 60 °C and claim #1.
          </div>
        )}

        {!error && !loading && designs.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800/80 text-xs font-medium text-slate-400">
                  <th scope="col" className="py-3 pl-6 pr-3 w-12">
                    #
                  </th>
                  <th scope="col" className="px-3 py-3">
                    Nickname
                  </th>
                  <th scope="col" className="px-3 py-3 text-right">
                    Power
                  </th>
                  <th scope="col" className="px-3 py-3 text-right">
                    Radiator
                  </th>
                  <th scope="col" className="px-3 py-3 text-right">
                    Sun
                  </th>
                  <th scope="col" className="px-3 py-3">
                    Coating
                  </th>
                  <th scope="col" className="px-3 py-3 text-right">
                    Temp
                  </th>
                  <th scope="col" className="py-3 pl-3 pr-6 text-right">
                    Launch Cost
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono text-xs tabular-nums">
                {designs.map((row, index) => {
                  const isHighlighted = row.id === highlightedId;
                  const flats = formatHdbFlats(row.area_m2 / HDB_4_ROOM_AREA_M2);
                  return (
                    <tr
                      key={row.id}
                      className={`transition-colors ${
                        isHighlighted ? 'bg-sky-500/15' : 'hover:bg-slate-800/35'
                      }`}
                    >
                      <td className="py-3 pl-6 pr-3 font-semibold text-slate-400">
                        {index + 1}
                      </td>
                      <td className="px-3 py-3 font-sans text-sm font-medium text-slate-100 max-w-[160px] truncate">
                        {row.nickname}
                      </td>
                      <td className="px-3 py-3 text-right text-slate-300">
                        {Number(row.power_mw).toFixed(1)} MW
                      </td>
                      <td className="px-3 py-3 text-right text-slate-300 whitespace-nowrap">
                        {Math.round(row.area_m2).toLocaleString('en-SG')} m²
                        <span className="ml-1 text-slate-500">({flats} flats)</span>
                      </td>
                      <td className="px-3 py-3 text-right text-slate-300">
                        {Math.round(row.sun_pct)}%
                      </td>
                      <td className="px-3 py-3 font-sans text-xs text-slate-300 whitespace-nowrap">
                        {formatCoatingLabel(row.coating)}
                      </td>
                      <td className="px-3 py-3 text-right text-emerald-400 whitespace-nowrap">
                        {Number(row.temp_c).toFixed(1)} °C
                      </td>
                      <td className="py-3 pl-3 pr-6 text-right font-semibold text-slate-100 whitespace-nowrap">
                        {formatSgd(row.cost_sgd)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Physics Reference Card (4 cols) */}
      <section
        id="physics"
        aria-labelledby="physics-heading"
        className="rounded-xl border border-slate-800 bg-[#111827] p-6 lg:col-span-4"
      >
        <h2 id="physics-heading" className="text-lg font-semibold text-slate-100">
          Why Space Cooling Is Hard
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">
          On Earth, air carries server heat away by convection. In orbit, there is no air—every
          watt of compute heat plus absorbed sunlight must leave as infrared radiation from your
          radiator panels.
        </p>

        <div className="mt-5 space-y-4 border-t border-slate-800 pt-4 text-xs">
          <div>
            <p className="font-medium text-slate-200">Heat out (both radiator faces)</p>
            <p className="mt-1 font-mono text-sky-300">
              P_out = ε · σ · A · 2 · (T⁴ − 3⁴)
            </p>
            <p className="mt-1 font-mono tabular-nums text-slate-400">
              {spec.emissivity} × 5.67×10⁻⁸ × {params.areaM2.toLocaleString('en-SG')} × 2 × (
              {result.tempK.toFixed(1)}⁴ − 3⁴) = {(result.radiatedOutW / 1e6).toFixed(2)} MW
            </p>
          </div>

          <div className="border-t border-slate-800/70 pt-3">
            <p className="font-medium text-slate-200">Heat in (servers + sunlight)</p>
            <p className="mt-1 font-mono text-amber-300">
              P_in = P_load + {SOLAR_IRRADIANCE_W_M2} · α · A · f_sun
            </p>
            <p className="mt-1 font-mono tabular-nums text-slate-400">
              {(result.heatLoadW / 1e6).toFixed(2)} MW + {(result.solarHeatW / 1e6).toFixed(2)} MW
              = {(result.totalHeatInW / 1e6).toFixed(2)} MW
            </p>
          </div>

          <div className="border-t border-slate-800/70 pt-3">
            <p className="font-medium text-slate-200">Launch economics (SGD)</p>
            <p className="mt-1 font-mono tabular-nums text-slate-400">
              {params.areaM2.toLocaleString('en-SG')} m² × 10 kg/m² × S$3,500/kg ={' '}
              <span className="text-slate-100">{formatSgd(result.launchCostSgd)}</span>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
