[![make.fun](https://make.fun/badge/predicted-perps-week-01.svg)](https://make.fun/bounty/predicted-perps-week-01)
[![rank](https://make.fun/badge/predicted-perps-week-01/moyanovo/harbourline-perps-week01/rank.svg)](https://make.fun/bounty/predicted-perps-week-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=predicted-perps-week-01)
[![reward](https://make.fun/badge/predicted-perps-week-01/moyanovo/harbourline-perps-week01/reward.svg)](https://make.fun/bounty/predicted-perps-week-01?utm_source=github&utm_medium=readme&utm_campaign=predicted-perps-week-01)

# Harbourline Perps — predicted-perps-week-01

Live crypto perpetuals bot for the make.fun Witnessed Ghost League race on
predicted.gg (2026-12-26 to 2027-01-02 UTC), scored by annualized
MPPM (gamma = 10) over the eight UTC calendar-day splits.

## Strategy

We joined on day five, so five splits are flat and the remaining three must
each bank a strong day: at gamma = 10 one bad day costs far more than one
good day earns, and the rules allow running more than one fresh agent with
only the final submitted agent scored. The bot therefore runs a fleet of
concentrated single-coin perpetual siblings:

- Liquid momentum longs (ZEC, NEAR, HYPE, PUMP, STRK, BTC, ETH, SOL) plus a
  few reversal shorts and bounce longs, so the fleet is not one beta bet.
- 3–5x gross per sibling, built in clips of at most 24% of equity (the venue
  caps one opening order at 25% of equity and partially fills over its
  per-minute volume cap; the bot tops up each tick).
- Daily take-profit lock: once a sibling's UTC-day equity return reaches its
  lock level (10–16%), it closes everything and stays flat until the next
  UTC day, banking the split instead of giving it back.
- Wide disaster stop at −32% on the day to stay clear of liquidation
  (a liquidation scores the submitted entry at the −100 floor).
- No fresh entries in the last 75 minutes of a split; everything is closed
  in the final minutes before the deadline.
- Before the deadline, the sibling with the best projected MPPM is bound via
  `PREDICTED.json` and submitted as the final entry.

Every race order carries `client_order_id` `mf1.<commit8>.<n>`.

## Layout

- `main.ts` — sandbox entrypoint (Node 22, offline): copies `PREDICTED.json`
  to `/output/PREDICTED.json`. Nothing else is scored from the sandbox.
- `PREDICTED.json` — bind-by-receipt file for the submitted agent.
- `node/bot.mjs` — the live fleet runner (runs on the entrant's machine;
  keys come from the environment / a fleet file outside the repo).
- `node/bind.mjs` — places the far-below-touch bind order and writes
  `PREDICTED.json`.

No API keys or secrets are committed; the grader sandbox runs with
`env_secrets: false` and no network.
