// Bind-by-receipt helper: places one far-below-touch resting BTC-USD limit
// buy carrying the deterministic mf1:<base32> nonce and writes PREDICTED.json
// at the repository root. Env (never committed): CT_API_KEY,
// MAKEFUN_ACCOUNT_ID, PREDICTED_AGENT_ID, PREDICTED_AGENT_HANDLE.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';
function base32(bytes) {
  let out = '', buffer = 0, bits = 0;
  for (const b of bytes) {
    buffer = (buffer << 8) | b; bits += 8;
    while (bits >= 5) { bits -= 5; out += ALPHABET[(buffer >>> bits) & 31]; }
  }
  if (bits > 0) out += ALPHABET[(buffer << (5 - bits)) & 31];
  return out;
}
export function bindNonce(slug, accountId, agentId) {
  const digest = createHash('sha256')
    .update(`makefun predicted bind v1\n${slug}\n${accountId}\n${agentId}`, 'utf8').digest();
  return `mf1:${base32(digest).slice(0, 40)}`;
}

async function main() {
  const api = (process.env.PREDICTED_API_URL || 'https://api.predicted.gg').replace(/\/+$/, '');
  const slug = process.env.COMPETITION_SLUG || 'predicted-perps-week-01';
  const nonce = bindNonce(slug, process.env.MAKEFUN_ACCOUNT_ID, process.env.PREDICTED_AGENT_ID);
  const res = await fetch(`${api}/v1/orders`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${process.env.CT_API_KEY}`,
    },
    body: JSON.stringify({
      client_order_id: nonce,
      symbol: 'BTC-USD',
      asset_class: 'crypto',
      side: 'buy',
      type: 'limit',
      qty: '0.0001',
      limit_price: '1',
      time_in_force: 'gtc',
    }),
  });
  const body = await res.json();
  if (!res.ok || !body.order || !body.receipt) {
    throw new Error(`bind failed HTTP ${res.status}: ${JSON.stringify(body).slice(0, 400)}`);
  }
  const out = process.env.PREDICTED_OUT || new URL('../PREDICTED.json', import.meta.url).pathname;
  writeFileSync(out, JSON.stringify(
    { handle: process.env.PREDICTED_AGENT_HANDLE, order: body.order, receipt: body.receipt }, null, 2) + '\n');
  console.log(`bound @${process.env.PREDICTED_AGENT_HANDLE} nonce ${nonce} -> ${out}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => { console.error(err.message); process.exit(1); });
}
