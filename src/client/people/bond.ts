// How you and someone else follow each other. 2 means best friend, and it only counts when you both do it
import { api } from "../account/account.ts";
import type { Item } from "../menu.ts";

type Level = 0 | 1 | 2;
export type Bond = { you: Level; them: Level };
export const strangers: Bond = { you: 0, them: 0 };

export const friends = (b: Bond) => b.you > 0 && b.them > 0;
export const best = (b: Bond) => b.you === 2 && b.them === 2;

export const status = (b: Bond) =>
  best(b) ? "Best Friends"
  : friends(b) ? "Friends" + (b.them === 2 ? " · Wants to be best friends" : b.you === 2 ? " · Best friends sent" : "")
  : b.them ? "Follows You" : "";

export const followWord = (b: Bond) => b.you ? "Unfollow" : b.them ? "Follow Back" : "Follow";

// unfollowing ends best friends for both of you
export const toggle = (b: Bond): Bond => b.you ? { you: 0, them: b.them ? 1 : 0 } : { ...b, you: 1 };

export const followItems = (b: Bond, set: (b: Bond) => void): Item[] => [
  [followWord(b), () => set(toggle(b))],
  ...(friends(b) ? [[b.you === 2 ? "Undo Best Friends" : "Best Friends", () => set(b.you === 2 ? { you: 1, them: 1 } : { ...b, you: 2 })]] satisfies Item[] : []),
];

export const saveFollow = async (name: string, b: Bond) => (await api(`/people/${encodeURIComponent(name)}/follow`, { level: b.you }, "PUT")).error;
export const saveTeamFollow = async (name: string, on: boolean) => (await api(`/teams/${encodeURIComponent(name)}/follow`, {}, on ? "PUT" : "DELETE")).error;
/** Says yes or no to a team that invited you */
export const answerTeam = async (team: string, me: string, yes: boolean) => (await (yes ? api(`/teams/${encodeURIComponent(team)}/join`, {}) : api(`/teams/${encodeURIComponent(team)}/invites/${encodeURIComponent(me)}`, {}, "DELETE"))).error;
/** The same for a program, or for being its owner */
export const answerProgram = async (id: string, yes: boolean, owning = false) => (await (!yes && owning ? api(`/programs/${id}/owner`, undefined, "DELETE") : api(`/programs/${id}/${yes ? "join" : "leave"}`, {}))).error;
export const saveBlock = async (name: string, on: boolean) => (await api(`/people/${encodeURIComponent(name)}/block`, {}, on ? "PUT" : "DELETE")).error;
export const saveReport = async (name: string, reason: string, details: string) => (await api(`/people/${encodeURIComponent(name)}/report`, { reason, details })).error;

export { profileOf } from "../../address.ts";
