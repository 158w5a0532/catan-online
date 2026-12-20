# Settlers Online v10 (Verified Final 3D Edition) — Private Cloudflare Workers

## Private Access Password
- **Default password:** `SETTLERS2026` (in `wrangler.jsonc`)
- **Recommended:** Set `GAME_PASSWORD` as a **Secret** in Cloudflare Dashboard → **Workers & Pages** → **catan-online** → **Settings** → **Variables and Secrets** → **Add Secret**.

## Fixed in v10
1. **Board & Piece Rendering Fix:** Eliminated duplicate SVG `<defs>` IDs between the Lobby preview and Game board, cleared inactive boards on screen switch, and replaced SVG `<filter>` references with native CSS `drop-shadow` so hexes and settlements never disappear.
2. **Centered Password Lock Screen:** Added `#auth-screen` to the flexbox centering rule.
3. **Phone Landscape Guard:** Scoped landscape grid layout strictly to `#game-screen.active`.
4. **Zero Modal Soft-Locks:** Opening Guide (`📖`) or Menu (`⚙️`) during a Discard or Steal prompt restores the mandatory prompt automatically when closed.
5. **Clean Lobby Reset (Client & Server):** Returning to Lobby closes all modals, resets all per-match client state, and clears stale trade/discard/steal state on the server.
6. **Flicker-Free Dice Animation:** Mid-roll chat or bot updates no longer interrupt or flicker the dice tumble.
