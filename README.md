# Settlers Online (Catan) — Cloudflare Workers + Durable Objects

Complete 3–4 player online Catan game with optional AI bots, server-authoritative hidden hands, and zero-cost deployment on Cloudflare's Workers Free plan (no GitHub required).

## Quick Deploy to Cloudflare (3 Commands)

Requires **Node.js 20+**.

1. Unzip this folder and open a terminal inside `catan-online/`:
   ```bash
   npm install
   ```
2. Log in to your Cloudflare account (opens browser):
   ```bash
   npx wrangler login
   ```
3. Deploy live to your free `*.workers.dev` URL:
   ```bash
   npx wrangler deploy
   ```

To test locally before deploying:
```bash
npm run dev
```
Then open `http://localhost:8787` in one or more browser tabs.

## Playing with Friends & AI Bots
- Create a room and click **Copy Invite Link** to invite friends.
- In the lobby, the host can click **+ Add AI Bot** to fill any open seats (up to 4 total players), or **Remove** a bot if another human joins.
- Start the game once 3 or 4 seats are filled (any mix of humans and bots).
