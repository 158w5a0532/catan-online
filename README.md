# Settlers Online v13 — Private Cloudflare Workers

## What's New & Fixed in v13
1. **Unclipped Outer Ports:** Updated `#board-svg` and `#lobby-board-svg` `viewBox` to `-325 -320 650 640` so the board stays large on phones without slicing off top/bottom ports.
2. **Cache-Busting (`?v=13`):** Added `?v=13` to `/style.css`, `/app.js`, and all `/images/*.jpg` URLs so browsers and mobile Safari immediately drop stale cached assets after deploy.
3. **Verified 3D Tile Images:** All 6 diorama tile images (`wood.jpg`, `brick.jpg`, `sheep.jpg`, `wheat.jpg`, `ore.jpg`, `desert.jpg`) match their labels.
4. **Alphabet Chits on Game Board:** Random letters (`A`–`R`) render on non-desert hexes during `ROLL_OFF` and setup until all 2nd settlements & roads are placed, then numbers reveal and starting resources are granted.
5. **Mobile Portrait Fix:** Full-width board layout (no right-side dark strip) and larger mobile card/dock touch targets.
6. **Natural Dice with 7-Only Exception:** Numbers `2`–`6` and `8`–`12` keep their natural 2d6 bell curve; `7` is halved (~8%) with no back-to-back `7`s.
7. **7, Robber & Official Card Rules:**
   - 1st `7` per player: grace roll (no robber/steal).
   - 2nd+ `7` per player: no half-hand bank discard; move robber and steal only from adjacent opponents with `>= 7` cards.
   - Knight cards: official Catan rule — steal from any adjacent opponent with `1+` cards.
   - Development card deck: official 25-card hard limit (no recycling).
8. **Proactive Bot Trade Offers:** Bots propose up to 1 trade per turn when 1 card short of a build (auto-expiring after 15s if unanswered).
9. **Security & Room Lifecycle:** Host-only password, HMAC-signed passwordless invite links, single-use rooms expiring after `GAME_OVER` or UTC midnight, and round-based Quick Chat auto-clear.
