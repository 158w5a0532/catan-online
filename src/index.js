import { CatanRoom } from "./room.js";

export { CatanRoom };

function getExpectedPassword(env) {
  return String(env.GAME_PASSWORD || "SETTLERS2026").trim();
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const expected = getExpectedPassword(env);

    // 1. Password verification endpoint: POST /api/auth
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
      return Response.json({ ok: true });
    }

    // 2. Room join preflight check: GET /api/room/:code/check?token=...&pass=...
    const checkMatch = url.pathname.match(/^\/api\/room\/([A-Za-z0-9_-]{2,20})\/check$/);
    if (checkMatch) {
      const provided = String(url.searchParams.get("pass") || "").trim();
      if (!provided || provided !== expected) {
        return Response.json({ ok: false, error: "Invalid access password." }, { status: 401 });
      }
      const roomCode = checkMatch[1].toUpperCase();
      const id = env.CATAN_ROOM.idFromName(roomCode);
      const stub = env.CATAN_ROOM.get(id);
      const forwardUrl = new URL(request.url);
      forwardUrl.pathname = "/check";
      forwardUrl.searchParams.set("room", roomCode);
      return stub.fetch(new Request(forwardUrl, request));
    }

    // 3. Protected WebSocket route: /api/room/:code/ws?name=...&token=...&pass=...
    const wsMatch = url.pathname.match(/^\/api\/room\/([A-Za-z0-9_-]{2,20})\/ws$/);
    if (wsMatch) {
      const provided = String(url.searchParams.get("pass") || "").trim();
      if (!provided || provided !== expected) {
        return new Response("Unauthorized: invalid game password", { status: 401 });
      }
      const roomCode = wsMatch[1].toUpperCase();
      const id = env.CATAN_ROOM.idFromName(roomCode);
      const stub = env.CATAN_ROOM.get(id);
      const forwardUrl = new URL(request.url);
      forwardUrl.searchParams.set("room", roomCode);
      return stub.fetch(new Request(forwardUrl, request));
    }

    return new Response("Not found", { status: 404 });
  },
};
