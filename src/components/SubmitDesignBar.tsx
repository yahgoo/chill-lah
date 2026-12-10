import { useState, type FormEvent } from 'react';
import { Send } from 'lucide-react';
import {
  COATINGS,
  CONTEST_SUN_PCT,
  formatSgd,
  type ContestSubmissionEvaluation,
  type DesignParams,
} from '../lib/physics';

interface SubmitDesignBarProps {
  params: DesignParams;
  contestEval: ContestSubmissionEvaluation;
  submitting: boolean;
  feedback: { tone: 'success' | 'warning' | 'error'; message: string } | null;
  onSubmit: (nickname: string) => Promise<boolean>;
}

export function SubmitDesignBar({
  params,
  contestEval,
  submitting,
  feedback,
  onSubmit,
}: SubmitDesignBarProps) {
  const [nickname, setNickname] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const { contestResult } = contestEval;

  const handleFormSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    // Let contest rule checks (1 MW min toast, <60°C survival, MELTED block) run first
    if (!contestEval.eligible) {
      setValidationError(null);
      await onSubmit(nickname.trim());
      return;
    }

    const trimmed = nickname.trim();
    if (!trimmed) {
      setValidationError('Enter a nickname before submitting your design.');
      return;
    }
    setValidationError(null);
    const ok = await onSubmit(trimmed);
    if (ok) {
      setNickname('');
    }
  };

  return (
    <section
      id="submit"
      aria-label="Submit your orbital design"
      className="rounded-xl border border-slate-800 bg-[#111827] px-6 py-5"
    >
      <form
        onSubmit={handleFormSubmit}
        noValidate
        className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between"
      >
        <div className="flex-1 space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label htmlFor="nickname-input" className="text-sm font-semibold text-slate-100">
              Submit your design to the leaderboard
            </label>
            <div
              data-testid="contest-spec-summary"
              className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs tabular-nums text-slate-400"
            >
              <span className={params.powerMw < 1 ? 'text-amber-400' : ''}>
                {params.powerMw.toFixed(1)} MW
              </span>
              <span aria-hidden="true">·</span>
              <span>{params.areaM2.toLocaleString('en-SG')} m²</span>
              <span aria-hidden="true">·</span>
              <span className="text-sky-300">{CONTEST_SUN_PCT}% contest sun</span>
              <span aria-hidden="true">·</span>
              <span>{COATINGS[params.coating].label}</span>
              <span aria-hidden="true">·</span>
              <span className={contestResult.survived ? 'text-emerald-400' : 'text-red-400'}>
                {contestResult.tempC.toFixed(1)} °C ({contestResult.statusLabel})
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-200">{formatSgd(contestResult.launchCostSgd)}</span>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              id="nickname-input"
              name="nickname"
              type="text"
              maxLength={32}
              value={nickname}
              onChange={(e) => {
                setNickname(e.target.value);
                if (validationError) setValidationError(null);
              }}
              placeholder="Nickname (e.g. ChangiCool-01)"
              aria-invalid={validationError ? 'true' : 'false'}
              aria-describedby={validationError ? 'nickname-error' : undefined}
              className="w-full rounded-lg border border-slate-700 bg-[#090D16] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/40 sm:max-w-xs"
            />

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 whitespace-nowrap shrink-0"
            >
              <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{submitting ? 'Submitting…' : 'Submit my design'}</span>
            </button>

            <span className="text-xs text-slate-400">
              Rules: ≥ 1 MW · under 60 °C at 60% sun · best entry per nickname
            </span>
          </div>
        </div>
      </form>

      {validationError && (
        <p id="nickname-error" role="alert" className="mt-2.5 text-xs font-medium text-red-400">
          {validationError}
        </p>
      )}

      {!validationError && feedback && (
        <p
          role="status"
          data-testid="submit-feedback"
          className={`mt-2.5 text-xs font-medium ${
            feedback.tone === 'success'
              ? 'text-emerald-400'
              : feedback.tone === 'warning'
                ? 'text-amber-300'
                : 'text-red-400'
          }`}
        >
          {feedback.message}
        </p>
      )}
    </section>
  );
}
