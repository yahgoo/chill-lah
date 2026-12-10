import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Wind } from 'lucide-react';
import { ControlDeck } from './components/ControlDeck';
import { LeaderboardAndPhysics } from './components/LeaderboardAndPhysics';
import { OrbitalDiagram } from './components/OrbitalDiagram';
import { SubmitDesignBar } from './components/SubmitDesignBar';
import { Thermometer } from './components/Thermometer';
import {
  COATINGS,
  CONTEST_SUN_PCT,
  DEFAULT_DESIGN,
  evaluateContestSubmission,
  evaluateDesign,
  formatSgd,
  formatSgdCompact,
  rankSurvivingLeaderboard,
  type DesignParams,
  type DesignRecord,
} from './lib/physics';
import {
  fetchLeaderboard,
  isSupabaseConfigured,
  submitDesign,
  subscribeToDesignInserts,
} from './lib/supabase';

interface AppToast {
  tone: 'info' | 'warning';
  message: string;
}

export default function App() {
  const [params, setParams] = useState<DesignParams>(DEFAULT_DESIGN);
  const [fansSpinning, setFansSpinning] = useState(false);
  const [toast, setToast] = useState<AppToast | null>(null);
  const fanSpinTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [designs, setDesigns] = useState<DesignRecord[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);
  const [storageMode, setStorageMode] = useState<'supabase' | 'local'>(
    isSupabaseConfigured ? 'supabase' : 'local',
  );
  const [realtimeStatus, setRealtimeStatus] = useState<string>(
    isSupabaseConfigured ? 'CONNECTING' : 'LOCAL_PREVIEW',
  );
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitFeedback, setSubmitFeedback] = useState<{
    tone: 'success' | 'warning' | 'error';
    message: string;
  } | null>(null);

  const result = useMemo(() => evaluateDesign(params), [params]);
  const contestEval = useMemo(() => evaluateContestSubmission(params), [params]);

  const showToast = (nextToast: AppToast) => {
    setToast(nextToast);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 4500);
  };

  useEffect(() => {
    let active = true;

    async function loadInitial() {
      setLeaderboardLoading(true);
      const res = await fetchLeaderboard();
      if (!active) return;
      setStorageMode(res.mode);
      if (res.error) {
        setLeaderboardError(res.error);
      } else {
        setLeaderboardError(null);
        setDesigns(res.rows);
      }
      setLeaderboardLoading(false);
    }

    void loadInitial();

    const unsubscribe = subscribeToDesignInserts(
      (inserted) => {
        if (!active || !inserted.survived) return;
        setDesigns((prev) => rankSurvivingLeaderboard([...prev, inserted], 10));
        setHighlightedId(inserted.id);
      },
      (status) => {
        if (active) setRealtimeStatus(status);
      },
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (fanSpinTimerRef.current) window.clearTimeout(fanSpinTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const handleTurnOnFans = () => {
    setFansSpinning(true);
    showToast({ tone: 'info', message: 'No air in space. Fans do nothing.' });

    if (fanSpinTimerRef.current) window.clearTimeout(fanSpinTimerRef.current);
    fanSpinTimerRef.current = window.setTimeout(() => {
      setFansSpinning(false);
    }, 6500);
  };

  const handleSubmitDesign = async (nickname: string): Promise<boolean> => {
    // Enforce Rule (1): Mission needs at least 1 MW
    if (contestEval.reason === 'min_power') {
      showToast({ tone: 'warning', message: 'Mission needs at least 1 MW' });
      setSubmitFeedback({
        tone: 'warning',
        message: 'Mission needs at least 1 MW to submit a design.',
      });
      return false;
    }

    // Enforce Rule (2): Only surviving designs (< 60°C at 60% contest sun); MELTED (> 100°C) cannot be submitted
    if (!contestEval.eligible) {
      const rejectionMsg =
        contestEval.message ?? 'Only designs under 60 °C can be submitted.';
      showToast({
        tone: 'warning',
        message:
          contestEval.reason === 'melted'
            ? 'Design MELTED — cannot submit above 100 °C.'
            : 'Design overheated — must stay under 60 °C at 60% sun.',
      });
      setSubmitFeedback({
        tone: 'error',
        message: rejectionMsg,
      });
      return false;
    }

    setSubmitting(true);
    setSubmitFeedback(null);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast(null);

    // Rule (3): Fix sunlight at 60% for submitted designs for leaderboard fairness
    const { contestResult } = contestEval;
    const payload = {
      nickname,
      power_mw: Number(params.powerMw.toFixed(1)),
      area_m2: Math.round(params.areaM2),
      sun_pct: CONTEST_SUN_PCT,
      coating: COATINGS[params.coating].label,
      temp_c: Number(contestResult.tempC.toFixed(1)),
      cost_sgd: Math.round(contestResult.launchCostSgd),
      survived: true,
    };

    const res = await submitDesign(payload);
    setSubmitting(false);

    if (res.error || !res.record) {
      setSubmitFeedback({
        tone: 'error',
        message: `Could not save design: ${res.error ?? 'Unknown error'}`,
      });
      return false;
    }

    // Rule (4): Keep each nickname's single cheapest surviving design, top 10
    setDesigns((prev) => rankSurvivingLeaderboard([...prev, res.record!], 10));
    setHighlightedId(res.record.id);
    setSubmitFeedback({
      tone: 'success',
      message: `Saved "${res.record.nickname}" at ${CONTEST_SUN_PCT}% contest sun (${res.record.temp_c.toFixed(1)} °C, ${formatSgd(res.record.cost_sgd)}). Leaderboard keeps your single cheapest surviving entry.`,
    });

    return true;
  };

  const scrollToSubmit = () => {
    const el = document.getElementById('nickname-input');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus();
    }
  };

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100">
      {/* Top Bar — 3-zone contract */}
      <header className="border-b border-slate-800/90 bg-[#090D16]">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-8 px-5 py-3.5 sm:px-8">
          <a
            href="#simulator"
            className="font-display text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0"
          >
            Chill Lah!
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400"
          >
            <a
              href="#simulator"
              className="transition-colors hover:text-slate-100 whitespace-nowrap shrink-0"
            >
              Simulator
            </a>
            <a
              href="#leaderboard"
              className="transition-colors hover:text-slate-100 whitespace-nowrap shrink-0"
            >
              Leaderboard
            </a>
            <a
              href="#physics"
              className="transition-colors hover:text-slate-100 whitespace-nowrap shrink-0"
            >
              Heat Math
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={scrollToSubmit}
              className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 whitespace-nowrap shrink-0"
            >
              Submit Design
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1320px] space-y-6 px-5 py-7 sm:px-8">
        {/* Compact Hero Headline & Game Tagline */}
        <section className="space-y-1.5">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl lg:text-[2.2rem] lg:leading-tight lg:whitespace-nowrap">
            Chill Lah! Can your space data centre survive?
          </h1>
          <p className="max-w-3xl text-sm text-slate-300 sm:text-[15px]">
            Cheapest data centre that doesn&apos;t cook itself wins.
          </p>
        </section>

        {/* Primary Two-Zone Simulator Workbench */}
        <div
          id="simulator"
          className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch"
        >
          {/* Left Control Column */}
          <div className="lg:col-span-4 flex flex-col">
            <div className="flex-1 flex flex-col [&>section]:flex-1">
              <ControlDeck
                params={params}
                result={result}
                fansSpinning={fansSpinning}
                onChange={setParams}
                onTurnOnFans={handleTurnOnFans}
                onReset={() => setParams(DEFAULT_DESIGN)}
              />
            </div>
          </div>

          {/* Right Thermal Stage: Orbital Schematic + Quantitative Metrics + Big Thermometer */}
          <div className="lg:col-span-8 grid grid-cols-1 gap-5 rounded-xl border border-slate-800 bg-[#111827] p-5 sm:grid-cols-12 items-stretch">
            <div className="flex flex-col justify-between gap-4 sm:col-span-8">
              <OrbitalDiagram
                params={params}
                result={result}
                fansSpinning={fansSpinning}
              />

              {/* Compact Heat-In Split Bar: Servers vs Absorbed Sunlight */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Heat sources entering radiator</span>
                  <span className="font-mono tabular-nums text-slate-300">
                    {Math.round((result.heatLoadW / result.totalHeatInW) * 100)}% servers ·{' '}
                    {Math.round((result.solarHeatW / result.totalHeatInW) * 100)}% sunlight
                  </span>
                </div>
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-sky-400"
                    style={{ width: `${(result.heatLoadW / result.totalHeatInW) * 100}%` }}
                  />
                  <div
                    className="h-full bg-amber-400"
                    style={{ width: `${(result.solarHeatW / result.totalHeatInW) * 100}%` }}
                  />
                </div>
              </div>

              {/* Quantitative Metrics Strip (SGD Launch Cost + Heat In/Out) */}
              <div className="grid grid-cols-1 gap-3 border-t border-slate-800 pt-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs font-medium text-slate-400">Launch cost</p>
                  <p
                    data-testid="launch-cost"
                    className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-50"
                  >
                    {formatSgdCompact(result.launchCostSgd)}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-400">
                    {formatSgd(result.launchCostSgd)}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-400">Radiator mass</p>
                  <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-50">
                    {result.radiatorMassKg.toLocaleString('en-SG')}
                    <span className="ml-1 text-xs font-normal text-slate-400">kg</span>
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-400">
                    10 kg/m² @ S$3,500/kg
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-400">Heat in = Heat out</p>
                  <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-50">
                    {(result.totalHeatInW / 1e6).toFixed(2)}
                    <span className="ml-1 text-xs font-normal text-slate-400">MW</span>
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-400">
                    {(result.heatLoadW / 1e6).toFixed(1)} MW IT + {(result.solarHeatW / 1e6).toFixed(2)} MW sun
                  </p>
                </div>
              </div>
            </div>

            {/* Big Thermometer Column */}
            <div className="sm:col-span-4 flex flex-col [&>div]:flex-1">
              <Thermometer result={result} />
            </div>
          </div>
        </div>

        {/* Submit Design Strip */}
        <SubmitDesignBar
          params={params}
          contestEval={contestEval}
          submitting={submitting}
          feedback={submitFeedback}
          onSubmit={handleSubmitDesign}
        />

        {/* Leaderboard + Physics Breakdown */}
        <LeaderboardAndPhysics
          designs={designs}
          loading={leaderboardLoading}
          error={leaderboardError}
          mode={storageMode}
          realtimeStatus={realtimeStatus}
          highlightedId={highlightedId}
          params={params}
          result={result}
        />
      </main>

      {/* Subtle footer */}
      <footer className="mt-8 border-t border-slate-800/80 py-6">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-2 px-5 text-xs text-slate-500 sm:px-8">
          <span>Chill Lah! — Orbital Radiative Cooling Simulator</span>
          <span className="font-mono tabular-nums">
            σ = 5.67×10⁻⁸ W·m⁻²·K⁻⁴ · Solar constant = 1,361 W/m²
          </span>
        </div>
      </footer>

      {/* Toast Notification (Fans & Mission Rules) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="app-toast"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-lg border bg-[#0F172A] px-4 py-3 text-sm font-medium text-slate-100 shadow-lg ${
            toast.tone === 'warning' ? 'border-amber-500/50' : 'border-sky-500/40'
          }`}
        >
          {toast.tone === 'warning' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
          ) : (
            <Wind className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
