// Asks the server for things
import { change, here as forThisPage } from "../visit.ts";

/** Who this tab is showing. If another tab switched accounts, the server won't let this one change anything as the new one */
export const showing = { name: "" };

/** Finishes even if you go to another page first */
export async function call(path: string, body?: object, method = body ? "POST" : "GET", headers = {}) {
  if (method !== "GET") change();
  const plain = method === "GET" || method === "POST"; // some schools and work computers block the rest, so they go as /api/delete/... and index.ts turns them back
  try {
    const res = await fetch("/api" + (plain ? "" : "/" + method.toLowerCase()) + path, { method: plain ? method : "POST", body: body && JSON.stringify(body), headers: { ...showing.name && { "X-Account": showing.name }, ...body && { "Content-Type": "application/json", ...headers } } });
    const data = await res.json().catch(() => ({}));
    if (res.ok) return { data, code: "", error: "" };
    const error = res.status === 429 && !data.error ? "Too many tries. Wait a minute, then try again." : data.error ?? data.message ?? "Something broke on our end. Try again.";
    return { data, code: data.code as string, error: error as string };
  } catch {
    return { data: {} as any, code: "", error: "Can't reach the site. Check your internet." };
  } finally {
    if (method !== "GET") change();
  }
}
export const api = (...about: Parameters<typeof call>) => forThisPage(call(...about));
