# Quantitative Strategy Review: `predicted-perps-week-01`

## Headline Recommendation (Read First)

1. **CRITICAL FIX — Raise Daily TP Lock from `+12%` to `+25%` (with `+30–32%` upside tier).** With 5 flat days (Dec 26–30) and 3 active days (Dec 31, Jan 1, Jan 2), `+12%` × 3 days has a **hard mathematical ceiling of MPPM = `11.08`** — it **cannot beat current #25 (`12.4`) even with a 3-for-3 sweep** (`0%` chance of Top 25).
2. **Hard Ceiling Reality:** 5 flat days impose an absolute theoretical ceiling of **MPPM = `19.06`** (`19.03` net of `rf`) even at `+∞%` per day. MPPM `19.0` requires `+114.6%/day` × 3 (`+889%` cum) — Top 10 (`#10 = 18.9` now) is unreachable. **Optimize strictly for Top 25 paid places (`MPPM 14.5–17.0`).**
3. **Replace Static Siblings with Dynamic Daily Survivor Re-Branching (`N = 20`).** Static all-long collapses under crypto beta (`P(>=14.0) = 47–57%`, P25 MPPM `-11` to `-46`). Static 50/50 L/S fails on chop days (`P(>=15.0) = 78–88%`). Instead, deploy **10 paired L/S across 5 high-vol liquid coins on Dec 31**, then at **00:00 UTC Jan 1 and Jan 2**, rank survivors by banked MPPM and **re-split top survivors 50/50 L/S** (`P(>=15.0) = 99.8%` even at `ρ = 0.80`).
4. **Gross Leverage = `4.5x` (not `3x`, not `5x`).** Build via `19 × 24%`-equity clips (clears `>=10` fill gate on Day 1); close on TP in **1 single reduce-only market order** (OpenAPI allows closing >25% equity in one order). `4.5x` hits `+25%` on a `+5.56%` coin move while keeping `0.5x` margin/rejection headroom and `+2.0–2.5%` extra liquidation distance vs `5x`.
5. **Coins (from live `hl.json`):** Focus on **ZEC, NEAR, STRK, TAO, LIT (or PUMP/HYPE)** — all `hlMaxLev >= 5x`, `$31M–$670M` 24h vol, `1–8 bps` spread. **Avoid BANANA** (`30.3 bps` spread, `3x` HL cap) and **DASH** (`$2.5M` vol, `17.8 bps` spread).
6. **NO Stop-Loss.** Under sibling selection, a `-5%` or `-10%` stop destroys `P(>=15.0)` (`99.8% -> 16.2% / 47.2%`) via whipsaw while a `-5%` day is already dead for Top 25 (`MPPM = 6.23`). Let losers die and discard them.
7. **Jan 2 Final Day (`00:00–23:48Z`):** Split 2-day survivors: put **1 L/S pair on an early lock (`+15–18%` -> MPPM `14.8–15.2`, `100%` hit rate)** to bank Top 25, and run remaining pairs at **`+25–30%` (`MPPM 15.9–16.8`)**. Ratchet/flatten by **23:00–23:15 UTC** so Muse submits the winning sibling before `23:48:00Z` with zero open risk.

---

## 1. Exact MPPM($\gamma = 10$) Math & The 5-Flat-Day Ceiling

From `RULES.txt` (`T = 8` UTC splits: Dec 26 partial `12m`, Dec 27–Jan 1 full `24h`, Jan 2 partial `23h 48m`; annualized `365/yr`; `rf ≈ 4.5%/yr` prorated):

$$\text{MPPM}(10) = -\frac{365}{9} \ln\!\left(\frac{1}{8}\sum_{t=1}^{8}\left(\frac{1+r_t}{1+rf_t}\right)^{-9}\right)$$

With 5 flat days ($r_1 = \dots = r_5 = 0 \implies g_t \approx 1$), the average is bounded below by $5/8 = 0.625$:

- **Absolute ceiling (5 flat, 3 active $\to +\infty$):** $-\frac{365}{9}\ln(5/8) = \mathbf{19.06}$ (**`19.03`** net of `rf`).
- **Ceiling with 1 flat active day (6 flat, 2 active $\to +\infty$):** $-\frac{365}{9}\ln(6/8) = \mathbf{11.67}$ — **strictly below current #25 (`12.4`)**. Every winning sibling **must** be solidly green on **all 3** remaining days.

### Required Equal Daily Returns Over 3 Active Days (`rf = 4.5%/yr`)

| Target MPPM | Context | Req $r$/day | 3d Cum Return | Coin Move @3x | @4x | @4.5x | @4.8x |
| ---: | :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| **8.0** | Positive baseline | `+7.52%` | `+24.3%` | `2.51%` | `1.88%` | `1.67%` | `1.57%` |
| **10.8** | Current #50 | `+11.53%` | `+38.7%` | `3.84%` | `2.88%` | `2.56%` | `2.40%` |
| **12.4** | Current #25 (paid cut) | `+14.50%` | `+50.1%` | `4.83%` | `3.62%` | `3.22%` | `3.02%` |
| **14.0** | Safe projected #25 floor | `+18.33%` | `+65.7%` | `6.11%` | `4.58%` | `4.07%` | `3.82%` |
| **15.0** | Strong Top-25 target | `+21.46%` | `+79.2%` | `7.15%` | `5.36%` | `4.77%` | `4.47%` |
| **16.0** | Top-15–20 stretch | `+25.55%` | `+97.9%` | `8.52%` | `6.39%` | `5.68%` | `5.32%` |
| **17.0** | High-vol upside | `+31.45%` | `+127.2%` | `10.48%` | `7.86%` | `6.99%` | `6.55%` |
| **19.0** | Current #10 (`18.9`) | `+114.62%` | `+888.6%` | `38.21%` | `28.66%` | `25.47%` | `23.88%` |

### Why `+12%` TP Lock Is Fatal & Why Red Days Are Instant Death

- **TP Lock Ceilings (3-for-3 hit, net of `rf`):** `+10% -> 9.83` (FAIL), **`+12% -> 11.08` (FAILS #25)**, `+15% -> 12.64` (marginal), `+20% -> 14.56`, **`+25% -> 15.88`**, **`+30% -> 16.79`**, `+35% -> 17.42`.
- **Violent downside convexity of $(1+r)^{-9}$:** Given two locked `+25%` days, a 3rd day of:
  - `+15%` $\to$ **`14.77`** | `+10%` $\to$ **`13.76`** | `+5%` $\to$ **`12.22`** | `0%` $\to$ **`9.85`**
  - **`-2%` $\to$ `8.58`** | **`-5%` $\to$ `6.23`** | **`-10%` $\to$ `0.73`** | **`-15%` $\to$ `-7.37`**
- **Takeaway:** A single `-5%` day destroys two `+25%` days. Any sibling that closes red on Day 1 or Day 2 is mathematically dead for Top 25 — do not spend survivors or risk management trying to salvage red days.

---

## 2. Optimal TP Lock, Gross Leverage & Volatility Sensitivity

Simulations (`agy-sim.mjs`) model **15-min intraday lognormal paths** (75 steps Dec 31 from 05:15Z, 96 steps Jan 1, 93 steps Jan 2 to 23:15Z), `10 bps` round-trip taker+spread drag per notional, `3 bps/day` funding, conservative `10%` maintenance margin, and exact fill at `TP` (no discrete-bar overshoot).

**Why intraday barrier dynamics matter (Section 8 of sim):** Under `4.5x` and `σ = 11%`, intraday TP lock lifts `P(>=15.0)` from `68.0%` (close-only) to **`99.8%`**, because `+25%` equity only needs a `+5.56%` intraday excursion (`0.50σ`), which hits `55.9%` of single-sibling days (and `>92%` of paired L/S coin-days!).

### Leverage Choice: `4.5x` Sweet Spot

| Leverage | TP `+25%` `P(>=15.0)` | TP `+30%` `P(>=16.0)` | 1d Hit (`+25%`) | 1d Liq (`MM=10%`) | Operational Fit |
| :---: | :---: | :---: | :---: | :---: | :--- |
| **3.0x** | `83.8%` | `61.0%` | `41.2%` | `3.9%` | Too slow — misses TP in `σ=6–8%` |
| **4.0x** | `98.9%` | `93.3%` | `52.1%` | `14.8%` | Good conservative fallback |
| **4.5x** | **`99.8%`** | **`98.0%`** | **`55.9%`** | `22.0%` | **Optimal:** fast hit + `0.5x` order-cap safety buffer |
| **4.8x** | `100.0%` | `98.9%` | `57.7%` | `26.2%` | Marginal gain (`+0.2%`), tighter clip refusal/liq risk |

### TP Lock Choice Across Volatility Regimes (`L = 4.5x`, `N = 20`, Dynamic Re-Branching)

New Year's Eve/Day carries real risk of a **holiday volatility crush (`σ = 6–8%`)**:

- **At `σ = 11–15%` (current alt regime):** `Flat +25%` hits `P(>=15.0) = 99.8–100%` (`Med = 15.88`); `Flat +30%` hits `P(>=16.0) = 98.0–100%` (`Med = 16.79`); `Tiered 32/25/20%` hits `P(>=15.0) = 99.3–100%` and `P(>=16.0) = 89.1–99.3%` (`Med = 16.67–17.07`).
- **At `σ = 6%` (holiday vol-crush stress test):** `Flat +20%` preserves `P(>=12.4) = 93.2%`, `P(>=14.0) = 82.5%`; `Flat +25%` drops to `P(>=14.0) = 70.9%` (`Med = 15.26`); `Flat +30%` drops to `P(>=14.0) = 63.9%` (`Med = 14.84`).

**Recommended TP Policy:**
- **Default on Day 1–2:** **Tiered Ladder** — **6 pairs (12 siblings) at `+25%`** (core `15.88` MPPM engine, resilient down to `σ = 8%`) + **4 pairs (8 siblings) at `+32%`** (`17.07` MPPM upside if `σ >= 10%`). Keep Day-1 `+32%` winners in the `+32%` tier on Day 2!
- **Holiday-lull circuit breaker:** If by **16:00 UTC** on Dec 31 or Jan 1 realized alt range is muted (`<5%`) and `<4` siblings have locked, step un-locked `+25%` siblings down to **`+20%`** (ceiling `14.56`) to guarantee a deep survivor pool for the next day.

---

## 3. Sibling Allocation & The Crypto-Beta Correlation Trap

Leaderboard inspection (`leaderboard.json`, 5,408 entries) confirms the top meta: `#3` (192-sibling ZEC tree), `#4` (16-sibling ZEC), `#9` (48-sibling ZEC/NEAR dual-tree). With `N = 20` siblings, how you branch across days matters far more than picking 20 different coins:

| Architecture (`N = 20`, `L = 4.5x`, `TP = +25%`, `σ = 11%`) | `ρ = 0.65` `P(>=15.0)` | `ρ = 0.80` `P(>=15.0)` | `ρ = 0.80` P25 MPPM | Failure Mode |
| :--- | :---: | :---: | :---: | :--- |
| **A. Static All-Long (10 coins)** | `54.8%` | `45.0%` | **`-45.79`** | One market red day wipes out entire fleet |
| **B. Static L/S (10 coins, fixed 3d)** | `88.0%` | `78.3%` | `15.88` | Fails on alternating days (`U-D-U`, `D-U-D`) |
| **C. Static 8-Path Binary Tree (2.5 trees)** | `99.0%` | `99.3%` | `15.88` | Covers all 8 `{L,S}^3` paths; wastes siblings if a branch dies early |
| **D. Dynamic Survivor Re-Branching (5c)** | **`99.8%`** | **`99.8%`** | **`15.88`** | **Dominant:** zero beta exposure, concentrates all survivors |
| **E. Dynamic Tiered `32/25/20%` (5c)** | **`99.3%`** (`89.1% >= 16`) | **`98.6%`** (`88.9% >= 16`) | **`16.28`** | **Best risk-reward:** adds `16.7–17.1` ceiling |

### Operational Protocol for Dynamic Re-Branching (`N = 20`)

- **Day 1 (Dec 31, enter immediately ~05:15Z):** Deploy **10 paired Long/Short siblings across 5 coins** (`2 pairs × 5 coins`, or weighted `ZEC ×3, NEAR ×2, STRK ×2, TAO ×2, LIT ×1`). Every coin has both a Long and a Short sibling, so a `>=5.6%` move in *either* direction locks at least one winner.
- **23:55 UTC Reset:** Any sibling that already hit TP is flat. Any non-locked sibling still open at `23:55Z` closes cleanly (so Day 2 starts clean at `00:00Z` without stale direction bias).
- **Day 2 (Jan 1, `00:01Z`):** Rank all non-liquidated siblings by Day 1 return (`r_1`). Expect `~9–11` locked winners. Take the top winners in **adjacent pairs `(rank 1+2), (rank 3+4), ...`** and assign **one Long, one Short on the same coin**! Pair 0–1 (top `+32%` winners) stay at `+32%` TP; Pair 2–4 run `+25%` TP.
- **Day 3 (Jan 2, `00:01Z`):** Rank all surviving siblings by 2-day MPPM utility `-(g_1 + g_2)` (where `g_t = (1+r_t)^-9`). Expect `~4–6` two-day winners. Re-pair adjacent top ranks **50/50 L/S** across top coins.

### Live Coin Microstructure Filter (from `hl.json`)

| Tier / Action | Coin | 24h Vol | OI | 24h Chg | Funding/24h | Spread | HL MaxLev | Role |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| **Core (Use)** | **ZEC** | `$669.6M` | `$389.0M` | `+18.3%` | `+0.030%` | `1.0 bp` | `10x` | #1 core (2–3 L/S pairs); deepest high-vol perp |
| **Core (Use)** | **NEAR** | `$100.7M` | `$111.1M` | `+17.9%` | `+0.030%` | `4.6 bp` | `10x` | #2 core (2 pairs); strong idiosyncratic move |
| **Core (Use)** | **TAO** | `$110.9M` | `$29.7M` | `-11.2%` | `-0.364%` | `2.9 bp` | `5x` | #3 core (2 pairs); **decorrelated** (`-11%` on green day!) |
| **Core (Use)** | **STRK** | `$47.8M` | `$26.7M` | `+33.8%` | `+0.043%` | `6.1 bp` | `5x` | #4 core (2 pairs); highest active vol (`+34%`) |
| **Core (Use)** | **LIT** / **PUMP** | `$30.7M` / `$63.6M` | `$68M` / `$85M` | `+19.2%` / `+10.2%` | `+0.030%` | `7.9` / `5.3 bp` | `5x` / `10x` | #5 slot (1–2 pairs); HYPE (`$278M`, `1.8bp`) if lower spread preferred |
| **AVOID** | **BANANA** | `$10.6M` | `$1.3M` | `-29.3%` | `-0.052%` | **`30.3 bp`** | **`3x`** | **Skip:** `3x` HL cap + `~1.4%` equity spread drag at 4.5x |
| **AVOID** | **DASH** | `$2.5M` | `$2.1M` | `+23.6%` | `+0.030%` | **`17.8 bp`** | `5x` | **Skip:** thin `$2.1M` OI, gap-liquidation hazard |

*Note on TAO funding:* `-0.364%/24h` means longs earn `+1.6%/day` equity at 4.5x while shorts pay `-1.6%/day` — minor vs a `+25%` TP, and worthwhile for TAO's strong decorrelation from BTC beta.

---

## 4. Stop-Loss vs. No Stop-Loss (Under Sibling Selection)

**Verdict: Do NOT use a stop-loss.** (Or at most an extreme `-30%` equity cleanup strictly to stop polling dead accounts.)

- **Barrier physics:** For Brownian motion with upper barrier $+a$ (`+25%`) and lower barrier $-b$, $P(\text{hit } +a \text{ before } -b) = \frac{b}{a+b}$.
  - With a `-5%` stop: $5/(25+5) = 16.7\%$ theoretical (`20.6%` sim) — **79.3% of siblings get whipsawed out on `-1.1%` coin noise before ever reaching TP!**
  - With **no stop** (liquidation barrier at `~-55%` equity for `MM=10%` at `4.5x`): `1d Hit%` nearly **triples** to **`55.9%`**, and `P(>=15.0)` jumps from **`16.2%` to `99.8%`**.
- **Selection asymmetry:** Saving a losing sibling from `-100` (liquidation) to `-5%` (`MPPM = 6.23`) has **zero competition value** because we discard losers and only submit the single best sibling. Only **survivor count entering Day 2 and Day 3** matters.

---

## 5. Jan 2 Final Partial Day (`00:00–23:48Z`) Playbook

Jan 2 runs `23h 48m` (99.2% of a full day — *not* short like Dec 26's 12 min), **but `23:48:00Z` is the hard submission cutoff**. Submitting an un-flattened sibling risks last-minute mark slippage or liquidation right into the close.

1. **Split TP targets among 2-day survivors (`00:01Z` Jan 2):**
   - **Pair 0 (2 survivors, L/S on ZEC or NEAR): Early-lock at `+15–18%`.** Given `[+25%, +25%]` banked, `+15%` yields **MPPM `14.77`** and `+18%` yields **`15.20`**, with **`99.7–100.0%` hit probability** across 1 L/S pair! This secures a paid Top-25 slot early in the UTC day.
   - **Pairs 1+ (remaining 2–4+ survivors, L/S): Push `+25–30%`** to reach **MPPM `15.88–16.79`** (climb into `#15–20`).
   - Check live `leaderboard.json` `#25` at `00:00Z` Jan 2 and ensure the safe pair's Day 3 TP exceeds `live_#25 + 1.0 MPPM`.
2. **Afternoon profit ratchet (after `18:00Z` Jan 2):** If the safe pair hasn't locked yet, lower its TP to `max(+12%, req_for_rank25)` and attach a `-2.5%` trailing floor once equity exceeds `+10%`.
3. **Hard flatten & submit window (`23:00–23:15Z` Jan 2):** Flatten all remaining open positions by **`23:15Z`**. Select the highest-MPPM, zero-liquidation, `>=10`-fill, `>=80%`-tagged sibling, confirm it is **100% FLAT**, and submit before **`23:30Z`** (18 min safety buffer before `23:48:00Z`). Never reopen trades on the submitted sibling.

---

## 6. Liquidation Distance & Execution Hygiene

Exact adverse price move $x_{\text{liq}}$ from entry (before `~0.3–0.5%` fee/funding drag), where Long equity $1 - Lx = m L(1 - x)$ and Short equity $1 - Lx = m L(1 + x)$:

$$x_{\text{liq, long}} = \frac{1/L - m}{1 - m}, \qquad x_{\text{liq, short}} = \frac{1/L - m}{1 + m}$$

| Gross Lev | Long (`MM=10%`) | Short (`MM=10%`) | Long (`MM=5%`) | Short (`MM=5%`) | Bankruptcy (`0%`) | Clips to Enter (`24%`/clip) |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **3.0x** | `25.93%` | `21.21%` | `29.82%` | `26.98%` | `33.33%` | `13` clips |
| **4.0x** | `16.67%` | `13.64%` | `21.05%` | `19.05%` | `25.00%` | `17` clips |
| **4.5x** | **`13.58%`** | **`11.11%`** | **`18.13%`** | **`16.40%`** | `22.22%` | **`19` clips** |
| **4.75x** | `12.28%` | `10.05%` | `16.90%` | `15.29%` | `21.05%` | `20` clips |
| **5.0x** | `11.11%` | `9.09%` | `15.79%` | `14.29%` | `20.00%` | `21` clips (tight BP refusals) |

- **Short asymmetry:** Shorts liquidate **~18% closer** than longs at the same leverage because notional $|N| = L(1+x)$ *grows* as price rises against a short, increasing `maintenance_requirement`. Verify the venue's live `m = maintenance_requirement / (long_market_value + short_market_value)` on the first fill!
- **Fill-gate & exit hygiene:** Entering `4.5x` in `24%`-equity clips takes `19` fills + `1` full-qty reduce close = **20 fills on Day 1** (instantly clearing `gates.window_fills >= 10`). Tag **100%** of orders `mf1.<commit8>.<n>`. Close TP locks in a **single market order** (`qty = full position`, never clipped on exit).

---

## 7. Simulation Output (`node agy-sim.mjs`)

Reproducible with `node agy-sim.mjs` (pure Node.js stdlib, deterministic seed `20261231`, 2,000 Monte Carlo trials with common random numbers):

```text
=== 1. EXACT MPPM(gamma=10) MATH: 5 FLAT DAYS + 3 ACTIVE DAYS (T=8) ===
Hard ceiling (5 flat, 3 active -> +inf): 19.06 (rf=0) | 19.03 (rf=4.5%/yr)
Hard ceiling (6 flat, 2 active -> +inf): 11.67 (rf=0) — 1 flat day caps score < #25 (12.4)

Required EQUAL daily return on all 3 active days (rf=4.5%/yr):
Target MPPM | Req r/day | 3d Cum Ret | Move @3x | Move @4x | Move @4.5x | Move @4.8x
------------|-----------|------------|----------|----------|------------|-----------
        8.0 |     7.52% |      24.3% |    2.51% |    1.88% |      1.67% |      1.57%
       10.8 |    11.53% |      38.7% |    3.84% |    2.88% |      2.56% |      2.40%
       12.4 |    14.50% |      50.1% |    4.83% |    3.62% |      3.22% |      3.02%
       14.0 |    18.33% |      65.7% |    6.11% |    4.58% |      4.07% |      3.82%
       15.0 |    21.46% |      79.2% |    7.15% |    5.36% |      4.77% |      4.47%
       16.0 |    25.55% |      97.9% |    8.52% |    6.39% |      5.68% |      5.32%
       17.0 |    31.45% |     127.2% |   10.48% |    7.86% |      6.99% |      6.55%
       18.0 |    41.98% |     186.2% |   13.99% |   10.49% |      9.33% |      8.75%
       19.0 |   114.62% |     888.6% |   38.21% |   28.66% |     25.47% |     23.88%

Max MPPM ceiling by Daily TP Lock (3-for-3 hit, rf=4.5%/yr):
Daily TP | Max MPPM | 3d Cum Ret | Move @4.5x | vs #50(10.8) | vs #25(12.4)
---------|----------|------------|------------|--------------|-------------
+    10% |     9.83 | +    33.1% |      2.22% |         FAIL |         FAIL
+    12% |    11.08 | +    40.5% |      2.67% |         PASS |         FAIL
+    15% |    12.64 | +    52.1% |      3.33% |         PASS |         PASS
+    18% |    13.88 | +    64.3% |      4.00% |         PASS |         PASS
+    20% |    14.56 | +    72.8% |      4.44% |         PASS |         PASS
+    22% |    15.15 | +    81.6% |      4.89% |         PASS |         PASS
+    25% |    15.88 | +    95.3% |      5.56% |         PASS |         PASS
+    30% |    16.79 | +   119.7% |      6.67% |         PASS |         PASS
+    35% |    17.42 | +   146.0% |      7.78% |         PASS |         PASS

Asymmetric sensitivity — 2 days locked at +25%, 3rd day varies:
  [+25%, +25%, + 25%] -> MPPM =  15.88
  [+25%, +25%, + 15%] -> MPPM =  14.77
  [+25%, +25%, + 10%] -> MPPM =  13.76
  [+25%, +25%, +  5%] -> MPPM =  12.22
  [+25%, +25%, +  0%] -> MPPM =   9.85
  [+25%, +25%,  -2%] -> MPPM =   8.58
  [+25%, +25%,  -5%] -> MPPM =   6.23
  [+25%, +25%, -10%] -> MPPM =   0.73
  [+25%, +25%, -15%] -> MPPM =  -7.37

=== 2. LIQUIDATION DISTANCE (adverse price move %, before ~0.3-0.5% fee/funding drag) ===
Leverage | Long (MM=10%) | Short (MM=10%) | Long (MM=5%) | Short (MM=5%) | Bankruptcy (0%)
---------|---------------|----------------|--------------|---------------|----------------
   3.00x |        25.93% |         21.21% |       29.82% |        26.98% |          33.33%
   3.50x |        20.63% |         16.88% |       24.81% |        22.45% |          28.57%
   4.00x |        16.67% |         13.64% |       21.05% |        19.05% |          25.00%
   4.50x |        13.58% |         11.11% |       18.13% |        16.40% |          22.22%
   4.75x |        12.28% |         10.05% |       16.90% |        15.29% |          21.05%
   5.00x |        11.11% |          9.09% |       15.79% |        14.29% |          20.00%

=== 3. SIBLING ARCHITECTURE COMPARISON (N=20, L=4.5x, TP=+25%, MM=10%, sigma=11%, 2000 trials) ===
Architecture               | rho  | P>=12.4 | P>=14.0 | P>=15.0 | P>=16.0 | Med   | P25   | P90
---------------------------|------|---------|---------|---------|---------|-------|-------|------
A. Static All-Long (10c)   | 0.65 |   59.6% |   57.3% |   54.8% |    0.0% | 15.88 | -11.10 | 15.88
B. Static L/S (10c)        | 0.65 |   90.8% |   89.8% |   88.0% |    0.0% | 15.88 | 15.88 | 15.88
C. Static 8-Tree (3c)      | 0.65 |   99.8% |   99.5% |   99.0% |    0.0% | 15.88 | 15.88 | 15.88
D. Dynamic Rebranch (5c)   | 0.65 |  100.0% |   99.8% |   99.8% |    0.0% | 15.88 | 15.88 | 15.88
E. Dyn Tiered 32/25/20(5c) | 0.65 |  100.0% |   99.7% |   99.3% |   89.1% | 16.67 | 16.28 | 17.07
A. Static All-Long (10c)   | 0.80 |   49.6% |   47.0% |   45.0% |    0.0% | 12.08 | -45.79 | 15.88
B. Static L/S (10c)        | 0.80 |   83.0% |   80.2% |   78.3% |    0.0% | 15.88 | 15.88 | 15.88
C. Static 8-Tree (3c)      | 0.80 |   99.9% |   99.4% |   99.3% |    0.0% | 15.88 | 15.88 | 15.88
D. Dynamic Rebranch (5c)   | 0.80 |  100.0% |   99.8% |   99.8% |    0.0% | 15.88 | 15.88 | 15.88
E. Dyn Tiered 32/25/20(5c) | 0.80 |  100.0% |   99.7% |   98.6% |   88.9% | 16.67 | 16.28 | 17.07

=== 4. TP LOCK x LEVERAGE GRID (Dynamic Rebranch, N=20, 5c, rho=0.65, sigma=11%, MM=10%) ===
Lev  | TP   | P>=12.4 | P>=14.0 | P>=15.0 | P>=16.0 | P>=17.0 | Med   | 1d Hit% | 1d Liq%
-----|------|---------|---------|---------|---------|---------|-------|---------|--------
3.0x | +12% |    0.0% |    0.0% |    0.0% |    0.0% |    0.0% | 11.08 |   66.3% |    3.5%
3.0x | +15% |   99.9% |    0.0% |    0.0% |    0.0% |    0.0% | 12.64 |   60.0% |    3.7%
3.0x | +20% |   99.0% |   97.4% |    0.0% |    0.0% |    0.0% | 14.56 |   50.0% |    3.8%
3.0x | +25% |   97.3% |   91.5% |   83.8% |    0.0% |    0.0% | 15.88 |   41.2% |    3.9%
3.0x | +30% |   94.8% |   86.0% |   76.3% |   61.0% |    0.0% | 16.60 |   33.1% |    3.9%
3.0x | +35% |   92.5% |   81.0% |   69.7% |   51.8% |   31.2% | 16.10 |   26.1% |    3.9%
4.0x | +12% |    0.0% |    0.0% |    0.0% |    0.0% |    0.0% | 11.08 |   72.8% |   11.8%
4.0x | +15% |  100.0% |    0.0% |    0.0% |    0.0% |    0.0% | 12.64 |   67.9% |   13.0%
4.0x | +20% |  100.0% |  100.0% |    0.0% |    0.0% |    0.0% | 14.56 |   59.9% |   14.1%
4.0x | +25% |  100.0% |   99.5% |   98.9% |    0.0% |    0.0% | 15.88 |   52.1% |   14.8%
4.0x | +30% |   99.7% |   98.4% |   96.5% |   93.3% |    0.0% | 16.79 |   45.3% |   15.2%
4.0x | +35% |   99.2% |   96.3% |   92.6% |   86.6% |   75.4% | 17.42 |   38.9% |   15.4%
4.5x | +12% |    0.0% |    0.0% |    0.0% |    0.0% |    0.0% | 11.08 |   74.7% |   16.5%
4.5x | +15% |  100.0% |    0.0% |    0.0% |    0.0% |    0.0% | 12.64 |   70.0% |   18.4%
4.5x | +20% |  100.0% |  100.0% |    0.0% |    0.0% |    0.0% | 14.56 |   62.9% |   20.5%
4.5x | +25% |  100.0% |   99.8% |   99.8% |    0.0% |    0.0% | 15.88 |   55.9% |   22.0%
4.5x | +30% |   99.9% |   99.5% |   98.8% |   98.0% |    0.0% | 16.79 |   49.6% |   22.9%
4.5x | +35% |   99.7% |   98.5% |   97.3% |   94.5% |   88.7% | 17.42 |   43.6% |   23.4%
4.8x | +12% |    0.0% |    0.0% |    0.0% |    0.0% |    0.0% | 11.08 |   75.1% |   19.2%
4.8x | +15% |  100.0% |    0.0% |    0.0% |    0.0% |    0.0% | 12.64 |   70.8% |   21.4%
4.8x | +20% |  100.0% |  100.0% |    0.0% |    0.0% |    0.0% | 14.56 |   64.1% |   24.3%
4.8x | +25% |  100.0% |  100.0% |  100.0% |    0.0% |    0.0% | 15.88 |   57.7% |   26.2%
4.8x | +30% |  100.0% |   99.8% |   99.5% |   98.9% |    0.0% | 16.79 |   51.5% |   27.6%
4.8x | +35% |   99.9% |   99.3% |   98.5% |   97.0% |   93.6% | 17.42 |   46.0% |   28.4%

=== 5. VOLATILITY REGIME STRESS TEST (Dynamic Rebranch, N=20, 5c, rho=0.65, L=4.5x, MM=10%) ===
Sigma | Strategy / TP     | P>=12.4 | P>=14.0 | P>=15.0 | P>=16.0 | Med   | 1d Hit% | 1d Liq%
------|-------------------|---------|---------|---------|---------|-------|---------|--------
   6% | Flat +20%         |   93.2% |   82.5% |    0.0% |    0.0% | 14.56 |   41.6% |    4.3%
   6% | Flat +25%         |   88.3% |   70.9% |   54.8% |    0.0% | 15.26 |   31.9% |    4.3%
   6% | Flat +30%         |   82.1% |   63.9% |   47.6% |   30.6% | 14.84 |   23.7% |    4.3%
   6% | Tier 32/25/20%    |   85.0% |   65.6% |   47.6% |   23.2% | 14.92 |   29.4% |    4.3%
   8% | Flat +20%         |   99.9% |   98.8% |    0.0% |    0.0% | 14.56 |   53.4% |   11.4%
   8% | Flat +25%         |   98.9% |   95.8% |   92.0% |    0.0% | 15.88 |   44.7% |   11.7%
   8% | Flat +30%         |   97.4% |   91.0% |   83.8% |   72.1% | 16.79 |   36.7% |   11.9%
   8% | Tier 32/25/20%    |   98.2% |   93.3% |   84.8% |   58.3% | 16.28 |   42.3% |   11.8%
  11% | Flat +20%         |  100.0% |  100.0% |    0.0% |    0.0% | 14.56 |   62.9% |   20.5%
  11% | Flat +25%         |  100.0% |   99.8% |   99.8% |    0.0% | 15.88 |   55.9% |   22.0%
  11% | Flat +30%         |   99.9% |   99.5% |   98.8% |   98.0% | 16.79 |   49.6% |   22.9%
  11% | Tier 32/25/20%    |  100.0% |   99.7% |   99.3% |   89.1% | 16.67 |   54.0% |   22.1%
  15% | Flat +20%         |  100.0% |  100.0% |    0.0% |    0.0% | 14.56 |   68.4% |   27.0%
  15% | Flat +25%         |  100.0% |  100.0% |  100.0% |    0.0% | 15.88 |   63.1% |   30.0%
  15% | Flat +30%         |  100.0% |  100.0% |  100.0% |  100.0% | 16.79 |   58.3% |   32.3%
  15% | Tier 32/25/20%    |  100.0% |  100.0% |  100.0% |   99.3% | 17.07 |   61.6% |   30.6%

=== 6. STOP-LOSS VS NO STOP-LOSS (Dynamic Rebranch, N=20, 5c, L=4.5x, TP=+25%, sigma=11%, MM=10%) ===
Stop-Loss   | P>=12.4 | P>=14.0 | P>=15.0 | Med   | 1d Hit% | 1d Stop% | 1d Liq%
------------|---------|---------|---------|-------|---------|----------|--------
None (liq)  |  100.0% |   99.8% |   99.8% | 15.88 |   55.9% |     0.0% |   22.0%
-25% equity |   99.9% |   99.6% |   99.3% | 15.88 |   47.7% |    49.6% |    0.0%
-15% equity |   78.1% |   77.6% |   77.2% | 15.88 |   37.8% |    61.8% |    0.0%
-10% equity |   47.3% |   47.3% |   47.2% |  0.73 |   30.2% |    69.7% |    0.0%
-5% equity  |   16.2% |   16.2% |   16.1% |  6.23 |   20.6% |    79.3% |    0.0%
-3% equity  |    8.6% |    8.6% |    8.6% |  7.86 |   16.4% |    83.6% |    0.0%

=== 7. JAN 2 FINAL DAY LOCK LEVEL (Day 1=+25%, Day 2=+25% banked; L=4.5x, sigma=11%, MM=10%) ===
Day3 TP | Final MPPM | 1-sib P(hit) | 2-sib L/S P(>=1 hit) | 4-sib 2xL/S P(>=1 hit) | 1-sib P(liq)
--------|------------|--------------|----------------------|------------------------|-------------
+   10% |      13.76 |        78.1% |               100.0% |                 100.0% |        11.5%
+   12% |      14.22 |        74.9% |               100.0% |                 100.0% |        12.7%
+   15% |      14.77 |        70.1% |               100.0% |                 100.0% |        14.1%
+   18% |      15.20 |        65.9% |                99.7% |                 100.0% |        14.9%
+   20% |      15.44 |        62.6% |                99.3% |                 100.0% |        15.5%
+   25% |      15.88 |        55.4% |                96.4% |                  99.9% |        16.1%
+   30% |      16.18 |        49.1% |                90.5% |                  98.7% |        16.8%

=== 8. INTRADAY TP LOCK VS CLOSE-ONLY (Dynamic Rebranch, N=20, L=4.5x, TP=+25%, sigma=11%) ===
Intraday TP lock (15m): P>=12.4=100.0%  P>=14.0=99.8%  P>=15.0=99.8%  Med=15.88
Close-only (capped):    P>=12.4=93.8%  P>=14.0=83.2%  P>=15.0=68.0%  Med=15.71
```
