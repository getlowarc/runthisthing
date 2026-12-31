// Checks and answers that more than one route uses. The ones with res answer for you when it's a no
import type { D1Database } from "@cloudflare/workers-types";
import type { Response } from "express";
import { blocked, talksAt, tooNew } from "./things.ts";

export const odd = { error: "That request doesn't look right." }, signIn = { error: "Sign in first." }, noName = { error: "Pick a username first." },
  nobody = { error: "Nobody has that username." }, longBio = { error: "That bio is too long." };

/** Names nobody can take, as a person or a team */
export const reserved = /^(admin|administrator|mod|moderator|moderators|staff|support|system|official|rtt|runthisthing|lowarc)$/i;

/** Whether they picked a username yet */
export const named = (db: D1Database, person: string) => db.prepare("SELECT 1 FROM people WHERE id = ?").bind(person).first();
export const idOf = async (db: D1Database, name: string) => (await db.prepare("SELECT id FROM people WHERE name = ?").bind(name).first<{ id: string }>())?.id;

/** Whether they can comment or post right now, up to most a minute */
export async function canTalk(db: D1Database, res: Response, table: "comments" | "posts", most: number, person: string, now: number) {
  const who = await db.prepare(`SELECT (SELECT count(*) FROM ${table} WHERE author = people.id AND created > ?2 - 60000) AS lately, ${talksAt("?2")} AS wait FROM people WHERE id = ?1`).bind(person, now).first<{ lately: number; wait: number | null }>();
  if (!who) return void res.status(403).json(noName);
  if (who.wait) return void res.status(403).json({ error: tooNew });
  if (who.lately >= most) return void res.status(429).json({ error: `Too many ${table}. Wait a minute, then try again.` });
  return true;
}

/** Everyone with these usernames, all or none of them. Not anyone who blocked you, or who you blocked. word is invite or add */
export async function peopleFrom(db: D1Database, res: Response, names: unknown, me: string, word: string) {
  if (!Array.isArray(names) || !names.length || names.length > 50 || names.some(n => typeof n !== "string")) return void res.status(400).json({ error: `${word === "add" ? "Add" : "Invite"} 1 to 50 people at a time.` });
  const { results: who } = await db.prepare(`SELECT id, name, ${blocked("?2", "people.id")} AS blocked FROM people WHERE name IN (SELECT value FROM json_each(?1))`)
    .bind(JSON.stringify(names), me).all<{ id: string; name: string; blocked: number }>();
  if (who.length < new Set(names.map(n => n.toLowerCase())).size) return void res.status(404).json(nobody);
  const not = who.find(p => p.blocked);
  if (not) return void res.status(403).json({ error: `You can't ${word} ${not.name}.` });
  return who;
}

/** Saves the programs a profile or team shows as its picture and banner. from is SQL for whether p is one of ?1's. The one it has now can stay */
export async function setImages(db: D1Database, table: "people" | "teams", id: string | number, body: any, from: string) {
  for (const column of ["picture", "banner"]) if (typeof body?.[column] === "string") await db.prepare(`UPDATE ${table} SET ${column} = (SELECT p.id FROM programs p WHERE p.id = ?2 AND p.private = 0 AND p.thumb IS NOT NULL
    AND (p.id = ${table}.${column} OR ${from})) WHERE id = ?1`).bind(id, body[column]).run();
}
