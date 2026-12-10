import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import {
  COATINGS,
  evaluateDesign,
  rankSurvivingLeaderboard,
  type DesignParams,
  type DesignRecord,
} from './physics';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

export const isSupabaseConfigured =
  supabaseUrl.length > 0 &&
  supabaseAnonKey.length > 0 &&
  !supabaseUrl.includes('your-project-ref') &&
  !supabaseAnonKey.includes('your-supabase-anon-key');

let client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) {
    return null;
  }
  if (!client) {
    client = createClient(supabaseUrl, supabaseAnonKey);
  }
  return client;
}

const LOCAL_STORAGE_KEY = 'chill-lah-local-designs-v2';

function buildSeedDesigns(): DesignRecord[] {
  const presets: Array<{ id: string; nickname: string; params: DesignParams; minutesAgo: number }> = [
    {
      id: 'seed-1',
      nickname: 'ChangiCool-01',
      params: { powerMw: 1.0, areaM2: 1020, sunPct: 60, coating: 'white' },
      minutesAgo: 94,
    },
    {
      id: 'seed-2',
      nickname: 'MerlionOrbit',
      params: { powerMw: 1.0, areaM2: 1120, sunPct: 60, coating: 'white' },
      minutesAgo: 78,
    },
    {
      id: 'seed-3',
      nickname: 'KopiPengSat',
      params: { powerMw: 1.1, areaM2: 1210, sunPct: 60, coating: 'white' },
      minutesAgo: 61,
    },
    {
      id: 'seed-4',
      nickname: 'ToaPayohLEO',
      params: { powerMw: 1.2, areaM2: 1320, sunPct: 60, coating: 'white' },
      minutesAgo: 45,
    },
    {
      id: 'seed-5',
      nickname: 'JurongRadiator',
      params: { powerMw: 1.5, areaM2: 1580, sunPct: 60, coating: 'white' },
      minutesAgo: 29,
    },
    {
      id: 'seed-6',
      nickname: 'BishanThermal',
      params: { powerMw: 2.0, areaM2: 1920, sunPct: 60, coating: 'white' },
      minutesAgo: 17,
    },
    {
      id: 'seed-7',
      nickname: 'PunggolPayload',
      params: { powerMw: 2.5, areaM2: 2450, sunPct: 60, coating: 'white' },
      minutesAgo: 6,
    },
  ];

  const baseTime = Date.UTC(2026, 11, 10, 10, 0, 0);
  return presets.map((item) => {
    const res = evaluateDesign(item.params);
    return {
      id: item.id,
      nickname: item.nickname,
      power_mw: item.params.powerMw,
      area_m2: item.params.areaM2,
      sun_pct: item.params.sunPct,
      coating: COATINGS[item.params.coating].label,
      temp_c: Number(res.tempC.toFixed(1)),
      cost_sgd: Math.round(res.launchCostSgd),
      survived: res.survived,
      created_at: new Date(baseTime - item.minutesAgo * 60_000).toISOString(),
    };
  });
}

function readLocalDesigns(): DesignRecord[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      const seeds = buildSeedDesigns();
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(seeds));
      return seeds;
    }
    const parsed = JSON.parse(raw) as DesignRecord[];
    return Array.isArray(parsed) ? parsed : buildSeedDesigns();
  } catch {
    return buildSeedDesigns();
  }
}

function writeLocalDesigns(rows: DesignRecord[]): void {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(rows));
  } catch {
    // Ignore quota errors in private browsing
  }
}

export interface SubmitDesignPayload {
  nickname: string;
  power_mw: number;
  area_m2: number;
  sun_pct: number;
  coating: string;
  temp_c: number;
  cost_sgd: number;
  survived: boolean;
}

export async function fetchLeaderboard(): Promise<{
  rows: DesignRecord[];
  mode: 'supabase' | 'local';
  error?: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      rows: rankSurvivingLeaderboard(readLocalDesigns(), 10),
      mode: 'local',
    };
  }

  // Fetch a broad cheapest-first window so deduplicating to 1 best design per nickname still yields top 10 unique nicknames
  const { data, error } = await supabase
    .from('designs')
    .select(
      'id, nickname, power_mw, area_m2, sun_pct, coating, temp_c, cost_sgd, survived, created_at',
    )
    .eq('survived', true)
    .order('cost_sgd', { ascending: true })
    .limit(500);

  if (error) {
    return {
      rows: [],
      mode: 'supabase',
      error: error.message,
    };
  }

  return {
    rows: rankSurvivingLeaderboard((data ?? []) as DesignRecord[], 10),
    mode: 'supabase',
  };
}

export async function submitDesign(payload: SubmitDesignPayload): Promise<{
  record: DesignRecord | null;
  mode: 'supabase' | 'local';
  error?: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const localRecord: DesignRecord = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      ...payload,
      created_at: new Date().toISOString(),
    };
    const next = [...readLocalDesigns(), localRecord];
    writeLocalDesigns(next);
    return { record: localRecord, mode: 'local' };
  }

  const { data, error } = await supabase
    .from('designs')
    .insert(payload)
    .select(
      'id, nickname, power_mw, area_m2, sun_pct, coating, temp_c, cost_sgd, survived, created_at',
    )
    .single();

  if (error) {
    return {
      record: null,
      mode: 'supabase',
      error: error.message,
    };
  }

  return {
    record: data as DesignRecord,
    mode: 'supabase',
  };
}

export function subscribeToDesignInserts(
  onInsert: (record: DesignRecord) => void,
  onStatusChange?: (status: string) => void,
): () => void {
  const supabase = getSupabaseClient();
  if (!supabase) {
    onStatusChange?.('LOCAL_PREVIEW');
    return () => {};
  }

  const channel: RealtimeChannel = supabase
    .channel('designs-leaderboard-inserts')
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'designs',
      },
      (payload) => {
        if (payload.new) {
          onInsert(payload.new as DesignRecord);
        }
      },
    )
    .subscribe((status) => {
      onStatusChange?.(status);
    });

  return () => {
    void supabase.removeChannel(channel);
  };
}
