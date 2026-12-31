import { DurableObject } from "cloudflare:workers";

/** One room, see live.ts. Cloudflare only charges while it's awake, so it can't have timers or remember anything */
export class Room extends DurableObject {
  constructor(ctx: DurableObject["ctx"], env: unknown) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong")); // answers without waking up
  }
  fetch() {
    const { 0: theirs, 1: ours } = new WebSocketPair();
    this.ctx.acceptWebSocket(ours); // not ours.accept(), or it never sleeps
    return new Response(null, { status: 101, webSocket: theirs } as ResponseInit);
  }
  poke() { for (const tab of this.ctx.getWebSockets()) try { tab.send("new"); } catch {} } // it might be closing
  webSocketMessage(tab: WebSocket) { tab.close(1008); } // tabs only ever ping
  webSocketClose(tab: WebSocket) { try { tab.close(); } catch {} }
}
