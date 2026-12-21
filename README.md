# Settlers Online v12 — Private Cloudflare Workers

## What's New in v12
1. **Passwordless Invite Links (Host-Only Password):** Host unlocks with `GAME_PASSWORD`; shared invite URLs include an HMAC-signed room invite token so invited friends skip the password screen.
2. **Single-Use Rooms & UTC Day Expiration:** Each room key is valid for one game only and expires after `GAME_OVER` or at UTC midnight.
3. **Opening Dice Roll-Off (with Tie Re-Rolls):** Players roll to decide setup order; ties re-roll. 1st setup goes highest → lowest; 2nd setup goes lowest → highest.
4. **Alphabet-Backed Number Chits & Delayed Reveal:** Numbers are randomized every game and hidden behind random alphabet chits during both setup rounds. Once all 2nd settlements & roads are placed, numbers reveal automatically and starting resources are granted.
5. **Per-Player First-7 Grace Rule:** A player's 1st rolled `7` skips discard, robber, and steal; from their 2nd `7` onward, full `7` rules apply.
