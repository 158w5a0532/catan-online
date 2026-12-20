import { CatanRoom } from "./room.js";

export { CatanRoom };

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // WebSocket route: /api/room/:code/ws
    const match = url.pathname.match(/^\/api\/room\/([A-Za-z0-9_-]{2,20})\/ws$/);
    if (match) {
      const roomCode = match[1].toUpperCase();
      const id = env.CATAN_ROOM.idFromName(roomCode);
      const stub = env.CATAN_ROOM.get(id);
      const forwardUrl = new URL(request.url);
      forwardUrl.searchParams.set("room", roomCode);
      return stub.fetch(new Request(forwardUrl, request));
    }

    return new Response("Not found", { status: 404 });
  },
};
