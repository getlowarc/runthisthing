// Cloudflare's full types clash with the browser ones, so this is only what we use
declare module "cloudflare:workers" {
  export const env: { ASSETS: { fetch(url: URL): Promise<Response> }; DB: import("@cloudflare/workers-types").D1Database; FILES: import("@cloudflare/workers-types").R2Bucket; THUMBS?: import("@cloudflare/workers-types").R2Bucket; AI?: { run(model: string, input: object): Promise<any> }; EMAIL?: import("@cloudflare/workers-types").SendEmail; SITE?: string; SECRET?: string; TURNSTILE_SECRET?: string; GOOGLE_ID?: string; GOOGLE_SECRET?: string; GITHUB_ID?: string; GITHUB_SECRET?: string; STRIPE_KEY?: string; STRIPE_HOOK?: string;
    ROOMS?: { getByName(name: string): { fetch(req: Request): Promise<Response>; poke(): Promise<void> } } };
  export class DurableObject {
    constructor(ctx: DurableObject["ctx"], env: unknown);
    ctx: { acceptWebSocket(tab: WebSocket): void; getWebSockets(): WebSocket[]; setWebSocketAutoResponse(pair: WebSocketRequestResponsePair): void };
  }
  export function waitUntil(work: Promise<unknown>): void;
}

declare const WebSocketPair: new () => { 0: WebSocket; 1: WebSocket };
declare class WebSocketRequestResponsePair { constructor(ask: string, answer: string); }

declare module "cloudflare:node" {
  export function httpServerHandler(options: { port: number }): unknown;
}
