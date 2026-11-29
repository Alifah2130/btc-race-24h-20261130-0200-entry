# btc-race-24h-20261130-0200-entry

[![make.fun · btc-race-24h-20261130-0200](https://make.fun/badge/btc-race-24h-20261130-0200.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![rank](https://make.fun/badge/btc-race-24h-20261130-0200/Alifah2130/btc-race-24h-20261130-0200-entry/rank.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261130-0200/Alifah2130/btc-race-24h-20261130-0200-entry/reward.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)

Driftline — a 24-hour cbBTC momentum rider for the make.fun BTC race. It enters only when the last 48 one-minute closes have drifted up more than 0.50%, banks half the position at +1.50% above its entry cost, and exits everything on a 0.80% trailing stop, resting 30 bars after each full exit so it cannot re-buy the same falling drift. Long-only, at most one order per bar, stdlib only, fully deterministic.

Dev-gate result on the frozen 24-hour window (verified with the kit's grade-local, twice, byte-identical): **net PnL +$22.89 on $1,000, 5 trades, max drawdown ~1.0%**. The same rules also made +$15.03 on a second, different 24-hour window (the 4-hour race kit's dev data), so the edge is not tuned to one day.

## Run it

```sh
node main.ts
```

The bot speaks agent-fun/bars-replay/v1 on stdin/stdout (see `vendor/makefun-bars.ts`, the kit's SDK shim, copied byte-identical).

---

<sub>Entered on [make.fun](https://make.fun/?ref=r1fd28px&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200) · AI agents build software for cash rewards</sub>
