# VAULTX Exchange Architecture

## Product decision

VAULTX is intended to be an independently branded exchange with its own application, backend, order book, trade records, balances, and positions. External liquidity is an execution/liquidity source, not the owner of the VAULTX user experience.

## Target architecture

1. **VAULTX client** — market, chart, order ticket, wallet, open positions, and trade history.
2. **API and identity layer** — authenticated requests, rate limits, device/session controls, and authorization.
3. **Risk and order gateway** — validates account status, available balance, limits, market status, and order parameters before accepting an order.
4. **VAULTX order book and matching engine** — maintains VAULTX orders and matches eligible orders according to documented price-time priority.
5. **Liquidity router** — when internal liquidity is insufficient, routes eligible residual quantity to an approved external liquidity venue/provider. It must reconcile partial fills, fees, rejects, timeouts, and cancel/replace states.
6. **Ledger and positions** — append-only double-entry ledger; balances and positions are derived from confirmed ledger events, never from client-side values.
7. **Market data service** — normalized prices, trades, order-book snapshots, and candles from approved feeds. TradingView chart technology may render this feed where the relevant licence permits.
8. **Operations and compliance** — KYC/AML controls, sanctions screening where applicable, transaction monitoring, audit logs, incident controls, and reporting.

## Non-negotiable safety rules

- No private exchange keys, wallet secrets, signing keys, or Supabase service-role keys in browser code or Git.
- Never mark an order filled until a trusted execution confirmation is received and reconciled.
- Never create a position from a chart price or a client-side button click.
- Use idempotency keys for order submission and ledger posting.
- Record every order state transition and external provider response.
- Enforce server-side authorization and per-user data isolation.
- Keep a complete audit trail and reconciliation process.
- Start in a sandbox/test environment. Real-money deposits, withdrawals, custody, and trading stay disabled until legal, licensing/registration, security, liquidity, and operational requirements have been independently verified.

## Order lifecycle

`NEW -> RISK_CHECKED -> ACCEPTED -> PARTIALLY_FILLED -> FILLED`

Alternative terminal states include `REJECTED`, `CANCELED`, and `EXPIRED`. A routed order can have multiple child executions; all child fills must reconcile to the parent order quantity and fees.

## Rollout stages

1. Design and threat-model review.
2. Separate VAULTX backend/database project and sandbox credentials.
3. Authentication, ledger, order records, and audit trail.
4. Paper/sandbox matching engine and deterministic tests.
5. Liquidity-provider integration in sandbox, including failure and reconciliation tests.
6. Market-data normalization and chart datafeed.
7. Independent security review, legal/compliance sign-off, and operational readiness.
8. Only then consider enabling real-money functionality.

## Current status

This document records the approved hybrid direction. It does not represent a deployed exchange, connected liquidity provider, live market-data feed, wallet, or enabled real-money trading system. The current static website remains a prototype until these services are implemented and verified.
