# Settlers Online v9 (Final Polished 3D Edition) — Private Cloudflare Workers

## Private Access Password
- **Default password:** `SETTLERS2026` (in `wrangler.jsonc`)
- **Recommended:** Set `GAME_PASSWORD` as a **Secret** in Cloudflare Dashboard → **Workers & Pages** → **catan-online** → **Settings** → **Variables and Secrets** → **Add Secret**.

## Everything Fixed & Verified in v9
- **Mobile & iPad Host Controls:** Offline badges and 1-tap `🤖 Bot` takeover buttons directly on the mobile player strip and in the new `⚙️` Game Menu modal.
- **Non-Blocking Mobile Layout:** Dice tray and board hints dock cleanly outside the SVG hexes on phones/iPads so zero hexes, ports, or intersections are ever covered.
- **Phone Landscape Support:** Automatic side-by-side layout on landscape phones so the board stays large and playable.
- **Crisp Safari / iPad Rendering:** Removed CSS `rotateX` SVG blurriness while keeping 3D isometric diorama tiles, 3D extruded hex bases, drop shadows, and 3D card tilt/flip animations.
- **Windows / Mac / 13" Laptop Fit:** Responsive 5-card grid fits cleanly with zero horizontal overflow; spacious left-sidebar chat even with 4 players.
- **Smooth Bottom Sheets:** Scroll position preserved on Trade/Build/Cards drawers; tabbed Chat/Log sheet adapts cleanly when the mobile keyboard opens.
- **Mid-Game Menu (`⚙️`):** Leave Room, Copy Invite Link (with multi-browser fallback), Reset to Lobby (Host), and Offline Bot Takeover.
- **Strict Board Rules & Preflight Checks:** Lobby tile/number swaps block illegal adjacent 6s/8s; joining a full or started room shows an instant clear error message instead of looping reconnects.
