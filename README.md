# Settlers Online v12.1 (Fixed) — Private Cloudflare Workers

## What's Included
1. **Verified 3D Tile Images:** All 6 diorama tile images (`wood.jpg`, `brick.jpg`, `sheep.jpg`, `wheat.jpg`, `ore.jpg`, `desert.jpg`) match their labels.
2. **Alphabet Chits on Game Board:** Random letters (`A`–`R`) render on non-desert hexes during `ROLL_OFF` and `SETUP_*` until all 2nd settlements & roads are placed, then numbers reveal and starting resources are granted.
3. **Mobile Portrait Fix:** Full-width board layout (no right-side dark strip), tightened SVG `viewBox="-295 -275 590 550"`, and larger mobile card/dock touch targets.
4. **Natural Dice with 7-Only Exception:** Numbers `2`–`6` and `8`–`12` keep their natural 2d6 bell curve; `7` is halved (~8%) with no back-to-back `7`s.
5. **7 & Robber Rules (Option 2 + First-7 Grace + Official K1 Knights):**
   - 1st `7` per player: grace roll (no robber/steal).
   - 2nd+ `7` per player: no half-hand bank discard; move robber and steal only from adjacent opponents with `>= 7` cards.
   - Knight cards (K1): official Catan rule — steal from any adjacent opponent with `1+` cards.
   - Development card deck: official 25-card hard limit (no recycling).
6. **Proactive Bot Trade Offers:** Bots propose up to 1 trade per turn when 1 card short of a build (auto-expiring after 15s if unanswered).
7. **Security & Room Lifecycle:** Host-only password, HMAC-signed passwordless invite links, single-use rooms expiring after `GAME_OVER` or UTC midnight, and round-based Quick Chat auto-clear.
