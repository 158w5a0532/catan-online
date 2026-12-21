import { CatanRoom } from "./room.js";

export { CatanRoom };

function getExpectedPassword(env) {
  return String(env.GAME_PASSWORD || "SETTLERS2026").trim();
}

function getSigningSecret(env) {
  return String(env.INVITE_SECRET || env.GAME_PASSWORD || "SETTLERS2026-INVITE-KEY").trim();
}

function utcDayString(nowMs = Date.now()) {
  return new Date(nowMs).toISOString().slice(0, 10); // YYYY-MM-DD UTC
}

function base64UrlEncode(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function signInviteToken(env, roomCode, dayStr) {
  const secret = getSigningSecret(env);
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const payload = `${roomCode.toUpperCase()}:${dayStr}`;
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return `${dayStr}.${base64UrlEncode(sig)}`;
}

async function verifyInviteToken(env, roomCode, token) {
  if (!token || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [dayStr, sigPart] = parts;
  if (dayStr !== utcDayString()) return false; // Expired after UTC end of day
  const expected = await signInviteToken(env, roomCode, dayStr);
  return token === expected;
}

async function isAuthorizedForRoom(request, env, url, roomCode) {
  const expected = getExpectedPassword(env);
  const providedPass = String(url.searchParams.get("pass") || request.headers.get("X-Game-Password") || "").trim();
  if (providedPass && providedPass === expected) return true;

  const inviteToken = String(url.searchParams.get("invite") || request.headers.get("X-Room-Invite") || "").trim();
  if (inviteToken && await verifyInviteToken(env, roomCode, inviteToken)) return true;

  return false;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const expected = getExpectedPassword(env);
    const todayUtc = utcDayString();

    // 1. Host password verification + mints a day-scoped room invite token
    if (url.pathname === "/api/auth" && request.method === "POST") {
      let body = {};
      try {
        body = await request.json();
      } catch {
        return Response.json({ ok: false, error: "Invalid request" }, { status: 400 });
      }
      const provided = String(body.password || "").trim();
      if (!provided || provided !== expected) {
        return Response.json({ ok: false, error: "Incorrect password." }, { status: 401 });
      }
      const roomCode = String(body.room || "CATAN").toUpperCase().replace(/[^A-Z0-9_-]/g, "") || "CATAN";
      const inviteToken = await signInviteToken(env, roomCode, todayUtc);
      return Response.json({ ok: true, inviteToken, expiresUtcDay: todayUtc });
    }

    // 2. Room join preflight check: GET /api/room/:code/check?token=...&pass=...&invite=...
    const checkMatch = url.pathname.match(/^\/api\/room\/([A-Za-z0-9_-]{2,20})\/check$/);
    if (checkMatch) {
      const roomCode = checkMatch[1].toUpperCase();
      if (!(await isAuthorizedForRoom(request, env, url, roomCode))) {
        return Response.json({ ok: false, error: "Host password or valid room invite required." }, { status: 401 });
      }
      const id = env.CATAN_ROOM.idFromName(roomCode);
      const stub = env.CATAN_ROOM.get(id);
      const forwardUrl = new URL(request.url);
      forwardUrl.pathname = "/check";
      forwardUrl.searchParams.set("room", roomCode);
      forwardUrl.searchParams.set("utcDay", todayUtc);
      return stub.fetch(new Request(forwardUrl, request));
    }

    // 3. Protected WebSocket route: /api/room/:code/ws?name=...&token=...&pass=...&invite=...
    const wsMatch = url.pathname.match(/^\/api\/room\/([A-Za-z0-9_-]{2,20})\/ws$/);
    if (wsMatch) {
      const roomCode = wsMatch[1].toUpperCase();
      if (!(await isAuthorizedForRoom(request, env, url, roomCode))) {
        return new Response("Unauthorized: invalid game password or expired invite", { status: 401 });
      }
      const id = env.CATAN_ROOM.idFromName(roomCode);
      const stub = env.CATAN_ROOM.get(id);
      const forwardUrl = new URL(request.url);
      forwardUrl.searchParams.set("room", roomCode);
      forwardUrl.searchParams.set("utcDay", todayUtc);
      return stub.fetch(new Request(forwardUrl, request));
    }

    return new Response("Not found", { status: 404 });
  },
};
