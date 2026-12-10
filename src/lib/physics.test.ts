import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COATINGS,
  computeHeatOutW,
  CONTEST_SUN_PCT,
  evaluateContestSubmission,
  evaluateDesign,
  formatCoatingLabel,
  formatHdbFlats,
  formatSgd,
  getThermometerPercent,
  rankSurvivingLeaderboard,
  type DesignRecord,
} from './physics';

test('equilibrium temperature satisfies P_out === P_in across coatings and parameters', () => {
  const cases = [
    { powerMw: 0.1, areaM2: 100, sunPct: 0, coating: 'black' as const },
    { powerMw: 2.0, areaM2: 2000, sunPct: 65, coating: 'black' as const },
    { powerMw: 2.0, areaM2: 2000, sunPct: 65, coating: 'white' as const },
    { powerMw: 10.0, areaM2: 10000, sunPct: 100, coating: 'white' as const },
  ];

  for (const params of cases) {
    const res = evaluateDesign(params);
    const recomputedOut = computeHeatOutW(
      COATINGS[params.coating].emissivity,
      params.areaM2,
      res.tempK,
    );
    assert.ok(
      Math.abs(recomputedOut - res.totalHeatInW) < 1e-2,
      `Expected P_out (${recomputedOut}) to match P_in (${res.totalHeatInW})`,
    );
    assert.equal(res.radiatedOutW, recomputedOut);
  }
});

test('white paint runs significantly cooler than black paint in sunlight', () => {
  const black = evaluateDesign({
    powerMw: 2.0,
    areaM2: 2000,
    sunPct: 65,
    coating: 'black',
  });
  const white = evaluateDesign({
    powerMw: 2.0,
    areaM2: 2000,
    sunPct: 65,
    coating: 'white',
  });

  assert.equal(black.survived, false);
  assert.equal(black.band, 'red');
  assert.ok(black.tempC > 85 && black.tempC < 100);

  assert.equal(white.survived, true);
  assert.equal(white.band, 'green');
  assert.ok(white.tempC < 60);
  assert.ok(black.tempC - white.tempC > 30);
});

test('sunlight 0% gives identical temperature for black and white paint because emissivity is 0.9 for both', () => {
  const black = evaluateDesign({
    powerMw: 1.5,
    areaM2: 1200,
    sunPct: 0,
    coating: 'black',
  });
  const white = evaluateDesign({
    powerMw: 1.5,
    areaM2: 1200,
    sunPct: 0,
    coating: 'white',
  });

  assert.ok(Math.abs(black.tempC - white.tempC) < 1e-9);
  assert.equal(black.solarHeatW, 0);
});

test('temperature bands classify green (<60), amber (60-80), red (80-100), and melted (>100)', () => {
  const green = evaluateDesign({ powerMw: 0.5, areaM2: 1500, sunPct: 50, coating: 'white' });
  assert.equal(green.band, 'green');
  assert.equal(green.survived, true);
  assert.equal(green.isMelted, false);

  const amber = evaluateDesign({ powerMw: 1.0, areaM2: 800, sunPct: 50, coating: 'white' });
  assert.ok(amber.tempC >= 60 && amber.tempC < 80, `got ${amber.tempC}`);
  assert.equal(amber.band, 'amber');
  assert.equal(amber.survived, false);

  const red = evaluateDesign({ powerMw: 2.0, areaM2: 2000, sunPct: 65, coating: 'black' });
  assert.ok(red.tempC >= 80 && red.tempC <= 100, `got ${red.tempC}`);
  assert.equal(red.band, 'red');
  assert.equal(red.survived, false);

  const melted = evaluateDesign({ powerMw: 5.0, areaM2: 500, sunPct: 80, coating: 'black' });
  assert.ok(melted.tempC > 100, `got ${melted.tempC}`);
  assert.equal(melted.band, 'melted');
  assert.equal(melted.isMelted, true);
  assert.equal(melted.statusLabel, 'MELTED');
});

test('HDB flat equivalence and SGD launch cost follow exact formulas', () => {
  const res = evaluateDesign({
    powerMw: 1.0,
    areaM2: 900,
    sunPct: 50,
    coating: 'white',
  });

  assert.equal(res.hdbFlats, 10);
  assert.equal(res.radiatorMassKg, 9000);
  assert.equal(res.launchCostSgd, 31_500_000);
  assert.equal(formatHdbFlats(res.hdbFlats), '10');
  assert.equal(formatSgd(res.launchCostSgd), 'S$31,500,000');
});

test('contest submission enforces >= 1 MW, < 60°C survival, MELTED rejection, and fixed 60% sun', () => {
  const underPower = evaluateContestSubmission({
    powerMw: 0.9,
    areaM2: 2000,
    sunPct: 60,
    coating: 'white',
  });
  assert.equal(underPower.eligible, false);
  assert.equal(underPower.reason, 'min_power');
  assert.equal(underPower.message, 'Mission needs at least 1 MW');

  const melted = evaluateContestSubmission({
    powerMw: 6.0,
    areaM2: 400,
    sunPct: 0, // even in 0% practice sun, contest checks 60% sun
    coating: 'black',
  });
  assert.equal(melted.eligible, false);
  assert.equal(melted.reason, 'melted');
  assert.equal(melted.contestParams.sunPct, CONTEST_SUN_PCT);

  // At 0% practice sun, 1.0 MW & 850 m² white paint is ~55°C (survives practice),
  // but at 60% contest sun it exceeds 60°C and must be rejected!
  const practiceOnlyPass = evaluateDesign({
    powerMw: 1.0,
    areaM2: 850,
    sunPct: 0,
    coating: 'white',
  });
  assert.equal(practiceOnlyPass.survived, true);
  const contestCheck = evaluateContestSubmission({
    powerMw: 1.0,
    areaM2: 850,
    sunPct: 0,
    coating: 'white',
  });
  assert.equal(contestCheck.eligible, false);
  assert.equal(contestCheck.reason, 'overheated');

  // Valid submission: >= 1 MW and survives at 60% sun regardless of practice slider
  const valid = evaluateContestSubmission({
    powerMw: 1.0,
    areaM2: 1100,
    sunPct: 100,
    coating: 'white',
  });
  assert.equal(valid.eligible, true);
  assert.equal(valid.contestParams.sunPct, 60);
  assert.equal(valid.contestResult.survived, true);
});

test('leaderboard keeps only each nickname single best (cheapest surviving) design, top 10', () => {
  const rows: DesignRecord[] = [
    // Duplicate nicknames with different costs & casing
    {
      id: 'dup-expensive',
      nickname: 'KiasuSat',
      power_mw: 1.0,
      area_m2: 1500,
      sun_pct: 60,
      coating: 'White paint',
      temp_c: 42.1,
      cost_sgd: 52_500_000,
      survived: true,
      created_at: '2026-12-10T00:01:00Z',
    },
    {
      id: 'dup-cheapest',
      nickname: 'kiasusat ',
      power_mw: 1.0,
      area_m2: 1000,
      sun_pct: 60,
      coating: 'White paint',
      temp_c: 56.2,
      cost_sgd: 35_000_000,
      survived: true,
      created_at: '2026-12-10T00:05:00Z',
    },
    {
      id: 'dup-failed-cheaper',
      nickname: 'KiasuSat',
      power_mw: 1.0,
      area_m2: 500,
      sun_pct: 60,
      coating: 'White paint',
      temp_c: 95.0,
      cost_sgd: 17_500_000,
      survived: false,
      created_at: '2026-12-10T00:06:00Z',
    },
    ...Array.from({ length: 12 }, (_, idx) => ({
      id: `row-${idx}`,
      nickname: `Sat-${idx}`,
      power_mw: 1.0,
      area_m2: 1100 + idx * 100,
      sun_pct: 60,
      coating: 'White paint',
      temp_c: 45,
      cost_sgd: (1100 + idx * 100) * 35_000,
      survived: true,
      created_at: `2026-12-10T01:${String(idx).padStart(2, '0')}:00Z`,
    })),
  ];

  const ranked = rankSurvivingLeaderboard(rows, 10);
  assert.equal(ranked.length, 10);
  assert.equal(ranked[0].id, 'dup-cheapest');
  assert.equal(
    ranked.filter((r) => r.nickname.trim().toLowerCase() === 'kiasusat').length,
    1,
  );
  for (let i = 1; i < ranked.length; i++) {
    assert.ok(ranked[i - 1].cost_sgd <= ranked[i].cost_sgd);
  }
  assert.equal(formatCoatingLabel('white'), 'White paint');
  assert.equal(formatCoatingLabel('Black paint'), 'Black paint');
  assert.equal(getThermometerPercent(-80), 0);
  assert.equal(getThermometerPercent(160), 100);
});
