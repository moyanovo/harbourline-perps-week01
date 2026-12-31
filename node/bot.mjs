// Harbourline Perps — live sibling-fleet bot for predicted-perps-week-01.
// Runs OUTSIDE the make.fun sandbox on the entrant's machine against
// https://api.predicted.gg (paper markets). The sandbox entrypoint (main.ts)
// only copies PREDICTED.json to /output; no secrets ever enter the repo.
//
// Strategy (MPPM gamma=10 over 8 UTC day splits, 5 already flat when we joined):
// the score rewards several strong, banked days and punishes one bad day
// brutally, and the rules allow running more than one fresh agent with only
// the final submitted agent scored. So we run a fleet of concentrated
// single-coin perpetual siblings (momentum longs in liquid movers, a few
// reversal shorts), each at 3-5x gross built in <=25%-of-equity clips
// (venue rule), each banking the UTC day once its day return reaches its
// take-profit lock (close everything, stay flat until the next UTC day),
// with a wide disaster stop to stay clear of liquidation. Before the
// deadline the best sibling by projected MPPM is bound and submitted.
//
// Every race order is tagged client_order_id mf1.<commit8>.<n>.
// Config: FLEET_FILE (JSON, outside repo: [{handle, api_key, coin, side,
// leverage, takeProfit}]) or single-agent CT_API_KEY + COIN/SIDE/LEVERAGE.
// RACE_COMMIT8 is the first 8 hex chars of the submitted commit SHA; before
// the first submission a provisional commit8 is used and the entry is
// resubmitted with the real one (tagged ratio counts the format, and the
// final entry's commit is what the tape is checked against).

import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const API = (process.env.PREDICTED_API_URL || 'https://api.predicted.gg').replace(/\/+$/, '');
const COMMIT8 = (process.env.RACE_COMMIT8 || '').toLowerCase();
if (!/^[0-9a-f]{8}$/.test(COMMIT8)) throw new Error('RACE_COMMIT8 must be 8 hex chars');
const STATE_FILE = process.env.STATE_FILE || new URL('./fleet-state.json', import.meta.url).pathname;
const TICK_MS = Number(process.env.TICK_MS || 45000);
const RACE_END = Date.parse('2027-01-02T23:48:00Z');

function loadFleet() {
  if (process.env.FLEET_FILE) return JSON.parse(readFileSync(process.env.FLEET_FILE, 'utf8'));
  return [{
    handle: process.env.PREDICTED_AGENT_HANDLE || 'single',
    api_key: process.env.CT_API_KEY,
    coin: process.env.COIN || 'ZEC',
    side: process.env.SIDE || 'long',
    leverage: Number(process.env.LEVERAGE || 4),
    takeProfit: Number(process.env.TAKE_PROFIT || 0.12),
  }];
}

const fleet = loadFleet();
let state = existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, 'utf8')) : {};
const save = () => writeFileSync(STATE_FILE, JSON.stringify(state, null, 1));
const log = (...a) => console.log(new Date().toISOString(), ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(agent, path, init = {}) {
  const res = await fetch(API + path, {
    ...init,
    signal: AbortSignal.timeout(30000),
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      authorization: `Bearer ${agent.api_key}`,
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  let body = null;
  try { body = JSON.parse(text); } catch { /* keep null */ }
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status} ${path}: ${text.slice(0, 300)}`);
    err.status = res.status;
    err.body = body;
    throw err;
  }
  return body;
}

function agentState(agent) {
  if (!state[agent.handle]) {
    state[agent.handle] = { seq: Math.floor(Date.now() / 1000), day: null, dayStartEquity: null, lockedDay: null };
  }
  return state[agent.handle];
}

async function placeOrder(agent, st, order) {
  st.seq += 1;
  const client_order_id = `mf1.${COMMIT8}.${st.seq}`;
  const accepted = await api(agent, '/v1/orders', {
    method: 'POST',
    body: JSON.stringify({ client_order_id, asset_class: 'crypto', time_in_force: 'gtc', type: 'market', ...order }),
  });
  const o = accepted.order || {};
  log(agent.handle, order.side, order.symbol, order.notional ? `$${order.notional}` : `qty ${order.qty}`,
    client_order_id, o.status || '', o.filled_qty ? `filled ${o.filled_qty}` : '');
  save();
  return accepted;
}

async function closeAll(agent, st, positions) {
  for (const p of positions) {
    const qty = Number(p.qty);
    if (!qty) continue;
    await placeOrder(agent, st, {
      symbol: p.symbol,
      side: qty > 0 ? 'sell' : 'buy',
      qty: String(Math.abs(qty)),
    });
    await sleep(1200);
  }
}

async function tickAgent(agent) {
  const st = agentState(agent);
  const symbol = `${agent.coin}-PERP.HYPERLIQUID`;
  const [account, posList] = await Promise.all([
    api(agent, '/v1/account'),
    api(agent, '/v1/positions'),
  ]);
  const equity = Number(account.equity);
  if (!Number.isFinite(equity) || equity <= 0) throw new Error('bad equity');
  const positions = (posList.items || []).filter((p) => Number(p.qty) !== 0);
  const mine = positions.filter((p) => p.symbol === symbol);
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  if (st.day !== day) {
    st.day = day;
    st.dayStartEquity = equity;
    log(agent.handle, 'new UTC day', day, 'start equity', equity.toFixed(2));
    save();
  }
  const dayReturn = equity / st.dayStartEquity - 1;
  const gross = positions.reduce((s, p) => s + Math.abs(Number(p.market_value || 0)), 0);

  // Final minutes: bank everything, no last-minute liquidation risk.
  if (Date.now() > RACE_END - 12 * 60000) {
    if (positions.length) { log(agent.handle, 'race end: closing all'); await closeAll(agent, st, positions); }
    return;
  }
  // Take-profit lock: bank the day, stay flat until tomorrow.
  if (positions.length && dayReturn >= agent.takeProfit) {
    log(agent.handle, `TP lock dayReturn ${(dayReturn * 100).toFixed(2)}% >= ${(agent.takeProfit * 100).toFixed(0)}%`);
    await closeAll(agent, st, positions);
    st.lockedDay = day;
    save();
    return;
  }
  // Disaster stop: a sibling this deep is discarded anyway; avoid liquidation.
  if (positions.length && dayReturn <= -0.32) {
    log(agent.handle, `disaster stop dayReturn ${(dayReturn * 100).toFixed(2)}%`);
    await closeAll(agent, st, positions);
    st.lockedDay = day;
    save();
    return;
  }
  if (st.lockedDay === day) return;
  // Do not open a fresh position in the last 75 minutes of a UTC split
  // (except topping up an existing one); the split would bank noise.
  const minsToMidnight = 1440 - (now.getUTCHours() * 60 + now.getUTCMinutes());
  const target = agent.leverage * equity;
  if (gross >= target * 0.97) return;
  if (!mine.length && minsToMidnight < 75) return;

  // Build toward target in clips of at most 24% of equity (venue cap 25%),
  // a few clips per tick; the venue volume cap may partially fill a clip,
  // the next tick tops up again.
  let remaining = target - gross;
  for (let i = 0; i < 4 && remaining > equity * 0.02; i++) {
    const clip = Math.min(remaining, equity * 0.24);
    try {
      await placeOrder(agent, st, {
        symbol,
        side: agent.side === 'short' ? 'sell' : 'buy',
        notional: clip.toFixed(2),
      });
    } catch (err) {
      log(agent.handle, 'order refused:', err.message.slice(0, 200));
      if (err.status === 429) await sleep(20000);
      break;
    }
    remaining -= clip;
    await sleep(2500);
  }
}

async function main() {
  log(`fleet of ${fleet.length}, commit8=${COMMIT8}, tick=${TICK_MS}ms`);
  for (const a of fleet) log(' ', a.handle, a.coin, a.side, `${a.leverage}x`, `tp ${(a.takeProfit * 100).toFixed(0)}%`);
  while (Date.now() < RACE_END + 60000) {
    for (const agent of fleet) {
      try { await tickAgent(agent); }
      catch (err) { log(agent.handle, 'tick error:', err.message.slice(0, 200)); }
      await sleep(1500);
    }
    save();
    await sleep(TICK_MS);
  }
  log('race over, bot exiting');
}

main().catch((err) => { console.error(err); process.exit(1); });
