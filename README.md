# Settlers Online v11 — Private Cloudflare Workers

## What's New in v11
- **Round-Based Chat Auto-Clear:** Chat messages stay visible during the current round so players can negotiate trades, and automatically clear once **every player in the round has rolled the dice** (Game Log remains untouched).
- **Roll Progress Indicator:** The Chat tab shows `(X/N rolled)` so everyone can see when the round will reset.

## Private Access Password
- **Default password:** `SETTLERS2026` (in `wrangler.jsonc`)
- **Recommended:** Set `GAME_PASSWORD` as a **Secret** in Cloudflare Dashboard → **Workers & Pages** → **catan-online** → **Settings** → **Variables and Secrets** → **Add Secret**.
