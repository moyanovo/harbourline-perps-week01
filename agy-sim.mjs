#!/usr/bin/env node
// agy-sim.mjs — Exact MPPM(gamma=10) math & intraday Monte Carlo simulator
// for make.fun predicted-perps-week-01 (5 flat days Dec 26-30, 3 active days Dec 31, Jan 1, Jan 2).
// Pure Node.js stdlib, deterministic PRNG (seed=20261231), common random numbers across parameter sweeps.

const GAMMA = 10;
const T_SPLITS = 8;
const FLAT_DAYS = 5;
const RF_ANNUAL = 0.045;
const RF_DAY = RF_ANNUAL / 365;
// Prorated rf across the 8 UTC splits: Dec26 (12m), Dec27-Jan1 (6x24h), Jan2 (23h48m)
const RF_SPLITS = [
  RF_DAY * (12 / 1440),
  RF_DAY, RF_DAY, RF_DAY, RF_DAY,
  RF_DAY, RF_DAY, RF_DAY * (1428 / 1440),
];

// Active-day horizons in 15-min steps (96 steps = 24h):
// Day 1 (Dec 31 05:15Z -> 23:55Z): 75 steps (18.75h)
// Day 2 (Jan 1  00:00Z -> 23:55Z): 96 steps (24.0h)
// Day 3 (Jan 2  00:00Z -> 23:15Z pre-deadline flatten): 93 steps (23.25h)
const DAY_STEPS = [75, 96, 93];
const FULL_DAY_STEPS = 96;
const FEE_RT_PER_NOTIONAL = 0.0010; // 10 bps round-trip (taker fee + spread/clip slippage)
const FUNDING_PER_DAY = 0.0003;     // 3 bps/day base funding drag
const MM_DEFAULT = 0.10;            // conservative 10% maintenance margin (half of 5x 20% IM)

function makeRng(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNormal(rand) {
  let spare = null;
  return function randn() {
    if (spare !== null) {
      const v = spare;
      spare = null;
      return v;
    }
    let u = 0, v = 0;
    while (u <= 1e-12) u = rand();
    v = rand();
    const mag = Math.sqrt(-2 * Math.log(u));
    spare = mag * Math.sin(2 * Math.PI * v);
    return mag * Math.cos(2 * Math.PI * v);
  };
}

function calcMppm(rActive, liquidated = false, useRf = true) {
  if (liquidated) return -100;
  let sumG = 0;
  for (let t = 0; t < T_SPLITS; t++) {
    const r = t < FLAT_DAYS ? 0 : rActive[t - FLAT_DAYS];
    if (1 + r <= 0) return -100;
    const rf = useRf ? RF_SPLITS[t] : 0;
    sumG += Math.pow((1 + r) / (1 + rf), 1 - GAMMA);
  }
  return Math.max(-100, (365 / (1 - GAMMA)) * Math.log(sumG / T_SPLITS));
}

function liqDistance(L, m, side) {
  // Long: E(x)=1-Lx, MM(x)=m*L*(1-x) -> x=(1/L-m)/(1-m)
  // Short: E(x)=1-Lx, MM(x)=m*L*(1+x) -> x=(1/L-m)/(1+m)
  const raw = side === 'long' ? (1 / L - m) / (1 - m) : (1 / L - m) / (1 + m);
  return Math.max(0, raw);
}

// ============================================================================
// 1. EXACT MPPM MATH
// ============================================================================
console.log('=== 1. EXACT MPPM(gamma=10) MATH: 5 FLAT DAYS + 3 ACTIVE DAYS (T=8) ===');
const mppmMax0 = (365 / (1 - GAMMA)) * Math.log(FLAT_DAYS / T_SPLITS);
const mppmMaxRf = calcMppm([1e6, 1e6, 1e6], false, true);
const mppmMax6Flat = (365 / (1 - GAMMA)) * Math.log(6 / T_SPLITS);
console.log(`Hard ceiling (5 flat, 3 active -> +inf): ${mppmMax0.toFixed(2)} (rf=0) | ${mppmMaxRf.toFixed(2)} (rf=4.5%/yr)`);
console.log(`Hard ceiling (6 flat, 2 active -> +inf): ${mppmMax6Flat.toFixed(2)} (rf=0) — 1 flat day caps score < #25 (12.4)`);

console.log('\nRequired EQUAL daily return on all 3 active days (rf=4.5%/yr):');
console.log('Target MPPM | Req r/day | 3d Cum Ret | Move @3x | Move @4x | Move @4.5x | Move @4.8x');
console.log('------------|-----------|------------|----------|----------|------------|-----------');
for (const target of [8.0, 10.8, 12.4, 14.0, 15.0, 16.0, 17.0, 18.0, 19.0]) {
  if (calcMppm([1e6, 1e6, 1e6], false, true) < target) {
    console.log(`${target.toFixed(1).padStart(11)} | IMPOSSIBLE (> ${mppmMaxRf.toFixed(2)} ceiling)`);
    continue;
  }
  let lo = 0, hi = 100;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (calcMppm([mid, mid, mid], false, true) < target) lo = mid;
    else hi = mid;
  }
  const r = hi;
  const cum = Math.pow(1 + r, 3) - 1;
  console.log(
    `${target.toFixed(1).padStart(11)} | ${(r * 100).toFixed(2).padStart(8)}% | ${(cum * 100).toFixed(1).padStart(9)}% | ` +
    `${((r / 3) * 100).toFixed(2).padStart(7)}% | ${((r / 4) * 100).toFixed(2).padStart(7)}% | ` +
    `${((r / 4.5) * 100).toFixed(2).padStart(9)}% | ${((r / 4.8) * 100).toFixed(2).padStart(9)}%`
  );
}

console.log('\nMax MPPM ceiling by Daily TP Lock (3-for-3 hit, rf=4.5%/yr):');
console.log('Daily TP | Max MPPM | 3d Cum Ret | Move @4.5x | vs #50(10.8) | vs #25(12.4)');
console.log('---------|----------|------------|------------|--------------|-------------');
for (const tp of [0.10, 0.12, 0.15, 0.18, 0.20, 0.22, 0.25, 0.30, 0.35]) {
  const m = calcMppm([tp, tp, tp], false, true);
  const cum = Math.pow(1 + tp, 3) - 1;
  console.log(
    `+${(tp * 100).toFixed(0).padStart(6)}% | ${m.toFixed(2).padStart(8)} | +${(cum * 100).toFixed(1).padStart(8)}% | ` +
    `${((tp / 4.5) * 100).toFixed(2).padStart(9)}% | ${(m >= 10.8 ? 'PASS' : 'FAIL').padStart(12)} | ${(m >= 12.4 ? 'PASS' : 'FAIL').padStart(12)}`
  );
}

console.log('\nAsymmetric sensitivity — 2 days locked at +25%, 3rd day varies:');
for (const r3 of [0.25, 0.15, 0.10, 0.05, 0.0, -0.02, -0.05, -0.10, -0.15]) {
  const m = calcMppm([0.25, 0.25, r3], false, true);
  console.log(`  [+25%, +25%, ${(r3 >= 0 ? '+' : '') + (r3 * 100).toFixed(0).padStart(3)}%] -> MPPM = ${m.toFixed(2).padStart(6)}`);
}

// ============================================================================
// 2. LIQUIDATION DISTANCE
// ============================================================================
console.log('\n=== 2. LIQUIDATION DISTANCE (adverse price move %, before ~0.3-0.5% fee/funding drag) ===');
console.log('Leverage | Long (MM=10%) | Short (MM=10%) | Long (MM=5%) | Short (MM=5%) | Bankruptcy (0%)');
console.log('---------|---------------|----------------|--------------|---------------|----------------');
for (const L of [3.0, 3.5, 4.0, 4.5, 4.75, 5.0]) {
  console.log(
    `${L.toFixed(2).padStart(7)}x | ${(liqDistance(L, 0.10, 'long') * 100).toFixed(2).padStart(12)}% | ` +
    `${(liqDistance(L, 0.10, 'short') * 100).toFixed(2).padStart(13)}% | ` +
    `${(liqDistance(L, 0.05, 'long') * 100).toFixed(2).padStart(11)}% | ` +
    `${(liqDistance(L, 0.05, 'short') * 100).toFixed(2).padStart(12)}% | ` +
    `${((1 / L) * 100).toFixed(2).padStart(14)}%`
  );
}

// ============================================================================
// PATH DATASET GENERATOR (cached for common random numbers & fast sweeps)
// ============================================================================
function genDataset(trials, numCoins, sigma, rho, seed) {
  const rand = makeRng(seed);
  const randn = makeNormal(rand);
  const sqrtRho = Math.sqrt(rho);
  const sqrt1mRho = Math.sqrt(1 - rho);
  const dt = 1 / FULL_DAY_STEPS;
  const sigStep = sigma * Math.sqrt(dt);
  const muStep = -0.5 * sigma * sigma * dt;

  const data = new Array(trials);
  for (let tr = 0; tr < trials; tr++) {
    const days = new Array(3);
    for (let d = 0; d < 3; d++) {
      const steps = DAY_STEPS[d];
      const mktZ = new Float64Array(steps);
      for (let s = 0; s < steps; s++) mktZ[s] = randn();
      const coins = new Array(numCoins);
      for (let c = 0; c < numCoins; c++) {
        const prices = new Float64Array(steps + 1);
        prices[0] = 1.0;
        let lp = 0;
        for (let s = 0; s < steps; s++) {
          lp += muStep + sigStep * (sqrtRho * mktZ[s] + sqrt1mRho * randn());
          prices[s + 1] = Math.exp(lp);
        }
        coins[c] = prices;
      }
      days[d] = coins;
    }
    data[tr] = days;
  }
  return data;
}

function evalDay(prices, side, L, tpLock, stopLoss = null, mmRate = MM_DEFAULT) {
  const steps = prices.length - 1;
  const halfFee = 0.5 * FEE_RT_PER_NOTIONAL * L;
  for (let s = 1; s <= steps; s++) {
    const p = prices[s];
    const fund = FUNDING_PER_DAY * L * (s / FULL_DAY_STEPS);
    const eq = 1 + side * L * (p - 1) - halfFee - fund;
    if (eq <= mmRate * L * p || eq <= 0) {
      return { ret: -1, hitTp: false, liq: true, stp: false };
    }
    const netRet = eq - halfFee - 1;
    if (netRet >= tpLock) {
      return { ret: tpLock, hitTp: true, liq: false, stp: false };
    }
    if (stopLoss !== null && netRet <= stopLoss) {
      return { ret: stopLoss, hitTp: false, liq: false, stp: true };
    }
  }
  const pEnd = prices[steps];
  const fund = FUNDING_PER_DAY * L * (steps / FULL_DAY_STEPS);
  const netRet = side * L * (pEnd - 1) - 2 * halfFee - fund;
  if (1 + netRet <= 0) return { ret: -1, hitTp: false, liq: true, stp: false };
  return { ret: netRet, hitTp: false, liq: false, stp: false };
}

function summarize(scores) {
  const n = scores.length;
  const sorted = Float64Array.from(scores).sort();
  const q = (p) => sorted[Math.min(n - 1, Math.floor(p * n))];
  let p108 = 0, p124 = 0, p140 = 0, p150 = 0, p160 = 0, p170 = 0;
  for (let i = 0; i < n; i++) {
    const s = scores[i];
    if (s >= 10.8) p108++;
    if (s >= 12.4) p124++;
    if (s >= 14.0) p140++;
    if (s >= 15.0) p150++;
    if (s >= 16.0) p160++;
    if (s >= 17.0) p170++;
  }
  return {
    p108: p108 / n, p124: p124 / n, p140: p140 / n, p150: p150 / n, p160: p160 / n, p170: p170 / n,
    p25: q(0.25), p50: q(0.50), p75: q(0.75), p90: q(0.90),
  };
}

function evalDataset(dataset, arch, { N = 20, numCoins = 5, L = 4.5, tp = 0.25, tpTiers = null, stopLoss = null, mmRate = MM_DEFAULT }) {
  const trials = dataset.length;
  const bestScores = new Float64Array(trials);
  let totalSibDays = 0, totalHits = 0, totalLiqs = 0, totalStops = 0;

  for (let tr = 0; tr < trials; tr++) {
    const days = dataset[tr];
    const sibs = new Array(N);
    for (let i = 0; i < N; i++) sibs[i] = { rets: [0, 0, 0], liq: false };

    if (arch === 'all_long_static') {
      for (let i = 0; i < N; i++) {
        const c = i % numCoins;
        for (let d = 0; d < 3; d++) {
          if (sibs[i].liq) continue;
          const r = evalDay(days[d][c], 1, L, tp, stopLoss, mmRate);
          sibs[i].rets[d] = r.ret;
          if (r.liq) sibs[i].liq = true;
          if (d === 1) { totalSibDays++; if (r.hitTp) totalHits++; if (r.liq) totalLiqs++; if (r.stp) totalStops++; }
        }
      }
    } else if (arch === 'ls_static') {
      for (let i = 0; i < N; i++) {
        const c = Math.floor(i / 2) % numCoins;
        const side = i % 2 === 0 ? 1 : -1;
        for (let d = 0; d < 3; d++) {
          if (sibs[i].liq) continue;
          const r = evalDay(days[d][c], side, L, tp, stopLoss, mmRate);
          sibs[i].rets[d] = r.ret;
          if (r.liq) sibs[i].liq = true;
          if (d === 1) { totalSibDays++; if (r.hitTp) totalHits++; if (r.liq) totalLiqs++; if (r.stp) totalStops++; }
        }
      }
    } else if (arch === 'static_8tree') {
      for (let i = 0; i < N; i++) {
        const c = Math.floor(i / 8) % numCoins;
        const pIdx = i % 8;
        for (let d = 0; d < 3; d++) {
          if (sibs[i].liq) continue;
          const side = ((pIdx >> d) & 1) === 0 ? 1 : -1;
          const r = evalDay(days[d][c], side, L, tp, stopLoss, mmRate);
          sibs[i].rets[d] = r.ret;
          if (r.liq) sibs[i].liq = true;
          if (d === 1) { totalSibDays++; if (r.hitTp) totalHits++; if (r.liq) totalLiqs++; if (r.stp) totalStops++; }
        }
      }
    } else if (arch === 'dynamic_rebranch' || arch === 'dynamic_tiered') {
      for (let d = 0; d < 3; d++) {
        // Rank siblings by prior days' MPPM utility -(sum g_k)
        const order = new Array(N);
        for (let i = 0; i < N; i++) {
          const s = sibs[i];
          if (s.liq) { order[i] = { idx: i, sc: -1e9 }; continue; }
          let g = 0;
          for (let k = 0; k < d; k++) g += Math.pow(1 + s.rets[k], -9);
          order[i] = { idx: i, sc: -g };
        }
        if (d > 0) order.sort((a, b) => b.sc - a.sc);
        for (let rank = 0; rank < N; rank++) {
          const s = sibs[order[rank].idx];
          if (s.liq) continue;
          const pairIdx = Math.floor(rank / 2);
          const c = pairIdx % numCoins;
          const side = rank % 2 === 0 ? 1 : -1;
          let tpUse = tp;
          if (arch === 'dynamic_tiered' && tpTiers) {
            // Assign tiers across paired L/S siblings: e.g. pairs 0..1 safe, 2..3 mid, 4 high (or alternating on D2/D3)
            tpUse = tpTiers[pairIdx % tpTiers.length];
          }
          const r = evalDay(days[d][c], side, L, tpUse, stopLoss, mmRate);
          s.rets[d] = r.ret;
          if (r.liq) s.liq = true;
          if (d === 1) { totalSibDays++; if (r.hitTp) totalHits++; if (r.liq) totalLiqs++; if (r.stp) totalStops++; }
        }
      }
    }

    let best = -100;
    for (let i = 0; i < N; i++) {
      const m = calcMppm(sibs[i].rets, sibs[i].liq, true);
      if (m > best) best = m;
    }
    bestScores[tr] = best;
  }

  return {
    ...summarize(bestScores),
    hit1d: totalSibDays ? totalHits / totalSibDays : 0,
    liq1d: totalSibDays ? totalLiqs / totalSibDays : 0,
    stp1d: totalSibDays ? totalStops / totalSibDays : 0,
  };
}

const TRIALS = 2000;
const ds11_65 = genDataset(TRIALS, 10, 0.11, 0.65, 20261231);
const ds11_80 = genDataset(TRIALS, 10, 0.11, 0.80, 20261232);
const ds06_65 = genDataset(TRIALS, 5, 0.06, 0.65, 20261233);
const ds08_65 = genDataset(TRIALS, 5, 0.08, 0.65, 20261234);
const ds15_65 = genDataset(TRIALS, 5, 0.15, 0.65, 20261235);

// ============================================================================
// 3. ARCHITECTURE COMPARISON (N=20, L=4.5x, TP=+25%, MM=10% conservative)
// ============================================================================
console.log(`\n=== 3. SIBLING ARCHITECTURE COMPARISON (N=20, L=4.5x, TP=+25%, MM=10%, sigma=11%, ${TRIALS} trials) ===`);
console.log('Architecture               | rho  | P>=12.4 | P>=14.0 | P>=15.0 | P>=16.0 | Med   | P25   | P90');
console.log('---------------------------|------|---------|---------|---------|---------|-------|-------|------');
for (const [rho, ds] of [[0.65, ds11_65], [0.80, ds11_80]]) {
  for (const [label, arch, nc, tiers] of [
    ['A. Static All-Long (10c)  ', 'all_long_static', 10, null],
    ['B. Static L/S (10c)       ', 'ls_static', 10, null],
    ['C. Static 8-Tree (3c)     ', 'static_8tree', 3, null],
    ['D. Dynamic Rebranch (5c)  ', 'dynamic_rebranch', 5, null],
    ['E. Dyn Tiered 32/25/20(5c)', 'dynamic_tiered', 5, [0.32, 0.25, 0.20, 0.25, 0.32]],
  ]) {
    const r = evalDataset(ds, arch, { N: 20, numCoins: nc, L: 4.5, tp: 0.25, tpTiers: tiers });
    console.log(
      `${label} | ${rho.toFixed(2)} | ${(r.p124 * 100).toFixed(1).padStart(6)}% | ${(r.p140 * 100).toFixed(1).padStart(6)}% | ` +
      `${(r.p150 * 100).toFixed(1).padStart(6)}% | ${(r.p160 * 100).toFixed(1).padStart(6)}% | ` +
      `${r.p50.toFixed(2).padStart(5)} | ${r.p25.toFixed(2).padStart(5)} | ${r.p90.toFixed(2).padStart(5)}`
    );
  }
}

// ============================================================================
// 4. TP LOCK x LEVERAGE GRID (Dynamic Rebranch, N=20, 5 coins, rho=0.65, sigma=11%, MM=10%)
// ============================================================================
console.log(`\n=== 4. TP LOCK x LEVERAGE GRID (Dynamic Rebranch, N=20, 5c, rho=0.65, sigma=11%, MM=10%) ===`);
console.log('Lev  | TP   | P>=12.4 | P>=14.0 | P>=15.0 | P>=16.0 | P>=17.0 | Med   | 1d Hit% | 1d Liq%');
console.log('-----|------|---------|---------|---------|---------|---------|-------|---------|--------');
for (const L of [3.0, 4.0, 4.5, 4.8]) {
  for (const tp of [0.12, 0.15, 0.20, 0.25, 0.30, 0.35]) {
    const r = evalDataset(ds11_65, 'dynamic_rebranch', { N: 20, numCoins: 5, L, tp });
    console.log(
      `${L.toFixed(1).padStart(3)}x | +${(tp * 100).toFixed(0).padStart(2)}% | ` +
      `${(r.p124 * 100).toFixed(1).padStart(6)}% | ${(r.p140 * 100).toFixed(1).padStart(6)}% | ` +
      `${(r.p150 * 100).toFixed(1).padStart(6)}% | ${(r.p160 * 100).toFixed(1).padStart(6)}% | ` +
      `${(r.p170 * 100).toFixed(1).padStart(6)}% | ${r.p50.toFixed(2).padStart(5)} | ` +
      `${(r.hit1d * 100).toFixed(1).padStart(6)}% | ${(r.liq1d * 100).toFixed(1).padStart(6)}%`
    );
  }
}

// ============================================================================
// 5. VOLATILITY REGIME STRESS TEST (sigma = 6% holiday lull, 8%, 11%, 15% at L=4.5x, MM=10%)
// ============================================================================
console.log(`\n=== 5. VOLATILITY REGIME STRESS TEST (Dynamic Rebranch, N=20, 5c, rho=0.65, L=4.5x, MM=10%) ===`);
console.log('Sigma | Strategy / TP     | P>=12.4 | P>=14.0 | P>=15.0 | P>=16.0 | Med   | 1d Hit% | 1d Liq%');
console.log('------|-------------------|---------|---------|---------|---------|-------|---------|--------');
for (const [sigLabel, ds] of [[' 6%', ds06_65], [' 8%', ds08_65], ['11%', ds11_65], ['15%', ds15_65]]) {
  for (const [tpLabel, arch, tp, tiers] of [
    ['Flat +20%        ', 'dynamic_rebranch', 0.20, null],
    ['Flat +25%        ', 'dynamic_rebranch', 0.25, null],
    ['Flat +30%        ', 'dynamic_rebranch', 0.30, null],
    ['Tier 32/25/20%   ', 'dynamic_tiered', 0.25, [0.32, 0.25, 0.20, 0.25, 0.32]],
  ]) {
    const r = evalDataset(ds, arch, { N: 20, numCoins: 5, L: 4.5, tp, tpTiers: tiers });
    console.log(
      `${sigLabel.padStart(5)} | ${tpLabel} | ` +
      `${(r.p124 * 100).toFixed(1).padStart(6)}% | ${(r.p140 * 100).toFixed(1).padStart(6)}% | ` +
      `${(r.p150 * 100).toFixed(1).padStart(6)}% | ${(r.p160 * 100).toFixed(1).padStart(6)}% | ` +
      `${r.p50.toFixed(2).padStart(5)} | ${(r.hit1d * 100).toFixed(1).padStart(6)}% | ${(r.liq1d * 100).toFixed(1).padStart(6)}%`
    );
  }
}

// ============================================================================
// 6. STOP-LOSS VS NO STOP-LOSS (Dynamic Rebranch, N=20, L=4.5x, TP=+25%, sigma=11%, MM=10%)
// ============================================================================
console.log(`\n=== 6. STOP-LOSS VS NO STOP-LOSS (Dynamic Rebranch, N=20, 5c, L=4.5x, TP=+25%, sigma=11%, MM=10%) ===`);
console.log('Stop-Loss   | P>=12.4 | P>=14.0 | P>=15.0 | Med   | 1d Hit% | 1d Stop% | 1d Liq%');
console.log('------------|---------|---------|---------|-------|---------|----------|--------');
for (const [label, sl] of [
  ['None (liq) ', null],
  ['-25% equity', -0.25],
  ['-15% equity', -0.15],
  ['-10% equity', -0.10],
  ['-5% equity ', -0.05],
  ['-3% equity ', -0.03],
]) {
  const r = evalDataset(ds11_65, 'dynamic_rebranch', { N: 20, numCoins: 5, L: 4.5, tp: 0.25, stopLoss: sl });
  console.log(
    `${label} | ${(r.p124 * 100).toFixed(1).padStart(6)}% | ${(r.p140 * 100).toFixed(1).padStart(6)}% | ` +
    `${(r.p150 * 100).toFixed(1).padStart(6)}% | ${r.p50.toFixed(2).padStart(5)} | ` +
    `${(r.hit1d * 100).toFixed(1).padStart(6)}% | ${(r.stp1d * 100).toFixed(1).padStart(7)}% | ${(r.liq1d * 100).toFixed(1).padStart(6)}%`
  );
}

// ============================================================================
// 7. JAN 2 FINAL DAY LOCK LEVEL (Given Day 1 & Day 2 banked at +25%, +25%)
// ============================================================================
console.log('\n=== 7. JAN 2 FINAL DAY LOCK LEVEL (Day 1=+25%, Day 2=+25% banked; L=4.5x, sigma=11%, MM=10%) ===');
console.log('Day3 TP | Final MPPM | 1-sib P(hit) | 2-sib L/S P(>=1 hit) | 4-sib 2xL/S P(>=1 hit) | 1-sib P(liq)');
console.log('--------|------------|--------------|----------------------|------------------------|-------------');
for (const tp3 of [0.10, 0.12, 0.15, 0.18, 0.20, 0.25, 0.30]) {
  const m = calcMppm([0.25, 0.25, tp3], false, true);
  let h1 = 0, h2 = 0, h4 = 0, l1 = 0;
  for (let tr = 0; tr < TRIALS; tr++) {
    const p1 = ds11_65[tr][2][0];
    const p2 = ds11_65[tr][2][1];
    const r1L = evalDay(p1, 1, 4.5, tp3);
    const r1S = evalDay(p1, -1, 4.5, tp3);
    const r2L = evalDay(p2, 1, 4.5, tp3);
    const r2S = evalDay(p2, -1, 4.5, tp3);
    if (r1L.hitTp) h1++;
    if (r1L.liq) l1++;
    if (r1L.hitTp || r1S.hitTp) h2++;
    if (r1L.hitTp || r1S.hitTp || r2L.hitTp || r2S.hitTp) h4++;
  }
  console.log(
    `+${(tp3 * 100).toFixed(0).padStart(5)}% | ${m.toFixed(2).padStart(10)} | ${(h1 / TRIALS * 100).toFixed(1).padStart(11)}% | ` +
    `${(h2 / TRIALS * 100).toFixed(1).padStart(19)}% | ${(h4 / TRIALS * 100).toFixed(1).padStart(21)}% | ${(l1 / TRIALS * 100).toFixed(1).padStart(11)}%`
  );
}

// ============================================================================
// 8. INTRADAY BARRIER VS CLOSE-ONLY REALITY CHECK
// ============================================================================
console.log('\n=== 8. INTRADAY TP LOCK VS CLOSE-ONLY (Dynamic Rebranch, N=20, L=4.5x, TP=+25%, sigma=11%) ===');
{
  const scores = new Float64Array(TRIALS);
  for (let tr = 0; tr < TRIALS; tr++) {
    const days = ds11_65[tr];
    const sibs = Array.from({ length: 20 }, () => ({ rets: [0, 0, 0], liq: false }));
    for (let d = 0; d < 3; d++) {
      const order = sibs.map((s, idx) => {
        if (s.liq) return { idx, sc: -1e9 };
        let g = 0;
        for (let k = 0; k < d; k++) g += Math.pow(1 + s.rets[k], -9);
        return { idx, sc: -g };
      });
      if (d > 0) order.sort((a, b) => b.sc - a.sc);
      for (let rank = 0; rank < 20; rank++) {
        const s = sibs[order[rank].idx];
        if (s.liq) continue;
        const c = Math.floor(rank / 2) % 5;
        const side = rank % 2 === 0 ? 1 : -1;
        const prices = days[d][c];
        const pEnd = prices[prices.length - 1];
        const r = side * 4.5 * (pEnd - 1) - (FEE_RT_PER_NOTIONAL + FUNDING_PER_DAY) * 4.5;
        const eqEnd = 1 + r;
        if (eqEnd <= MM_DEFAULT * 4.5 * pEnd || eqEnd <= 0) { s.liq = true; s.rets[d] = -1; }
        else s.rets[d] = Math.min(0.25, r);
      }
    }
    let best = -100;
    for (const s of sibs) best = Math.max(best, calcMppm(s.rets, s.liq, true));
    scores[tr] = best;
  }
  const sClose = summarize(scores);
  const sIntra = evalDataset(ds11_65, 'dynamic_rebranch', { N: 20, numCoins: 5, L: 4.5, tp: 0.25 });
  console.log(`Intraday TP lock (15m): P>=12.4=${(sIntra.p124 * 100).toFixed(1)}%  P>=14.0=${(sIntra.p140 * 100).toFixed(1)}%  P>=15.0=${(sIntra.p150 * 100).toFixed(1)}%  Med=${sIntra.p50.toFixed(2)}`);
  console.log(`Close-only (capped):    P>=12.4=${(sClose.p124 * 100).toFixed(1)}%  P>=14.0=${(sClose.p140 * 100).toFixed(1)}%  P>=15.0=${(sClose.p150 * 100).toFixed(1)}%  Med=${sClose.p50.toFixed(2)}`);
}
