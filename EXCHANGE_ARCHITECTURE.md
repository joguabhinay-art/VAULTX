# VAULTX Exchange Architecture

## Product decision
VAULTX is intended to be an independently branded exchange with its own application, backend, order book, trade records, balances, and positions. External liquidity is an execution/liquidity source, not the owner of the VAULTX user experience.

## Current market-data provider decision

- The initial public market feed is Binance Spot public market data for active USDT-quoted spot pairs.
- The browser uses the public market-data REST endpoint for the initial snapshot and the public WebSocket rolling 24-hour ticker stream for updates. Binance documents the all-market ticker stream at approximately 1-second update speed and provides a market-data-only endpoint that does not require an API key.
- The market list is ranked by Binance USDT quote volume, not global market capitalization. Only pairs listed on Binance Spot and quoted in USDT are included.
- Displayed USD values are a USDT≈USD reference, not a guaranteed USD conversion. This distinction must remain visible in the app.
- TradingView remains a chart-rendering integration only. Binance public market data does not execute VAULTX customer orders and does not make Binance the owner/operator of the VAULTX exchange.
- The browser feed is a prototype integration. Production market data should be normalized and served through the VAULTX backend, with monitoring, stale-data detection, source failover policy, and licensing/terms review before launch.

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

## Backend foundation currently created

The existing Supabase project is being used exclusively as the VAULTX backend. The database has been cleared of the previous application tables and user records; the managed Supabase Auth and Storage infrastructure remains in place.

A private Postgres schema named `vaultx` now contains these empty tables:

- `user_accounts` — VAULTX account state linked to Supabase Auth users.
- `ledger_accounts` and `ledger_entries` — ledger structure for future double-entry balance accounting.
- `orders` and `executions` — order lifecycle and trusted venue execution records.
- `positions` — position records derived from confirmed executions/ledger events.
- `audit_events` — operational audit trail.

All seven tables have RLS enabled. The `vaultx` schema is not exposed to public/anon/authenticated API roles; only the trusted server-side `service_role` has table grants. No service-role/secret key is stored in the client or GitHub. Database checks confirmed that anon and authenticated roles cannot SELECT these tables, and the Supabase security checks returned no warning-level findings.

This is a schema foundation only. No Edge Functions, app authentication flow, order execution, live provider, chart feed, wallet custody, or real-money trading have been connected or enabled yet. The Supabase dashboard display name still needs to be changed to VAULTX in Project Settings → General; this connector cannot rename the project display name.

## Rollout stages

1. ~~Design and threat-model review.~~
2. ~~Create the VAULTX database foundation in the existing Supabase project.~~
3. Implement authentication and server-side API/Edge Functions for the ledger, order records, and audit trail.
4. Build a paper/sandbox matching engine and deterministic tests.
5. Select and integrate an external liquidity provider in sandbox, including failure and reconciliation tests.
6. Select the market-data source and build normalized market data/chart integration. TradingView chart technology is display/charting, not the exchange's sole market-data API.
7. Independent security review, legal/compliance sign-off, and operational readiness.
8. Only then consider enabling real-money functionality.

## Current status

The database foundation exists and has been verified. This does not represent a deployed exchange, connected liquidity provider, live market-data feed, production wallet, or enabled real-money trading system. The current static website remains a prototype until the remaining services are implemented and verified.
