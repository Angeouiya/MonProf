import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const ENTRY_COOKIE = "__Host-competence-entry";
export const ENTRY_SECONDS = 12 * 60 * 60;

type Settings = { ADMIN_ENTRY_SHA256?: string; NEXTAUTH_SECRET?: string };

function settings(): Settings {
  return { ADMIN_ENTRY_SHA256: process.env.ADMIN_ENTRY_SHA256, NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET };
}

function signature(expires: number, env: Settings) {
  const digest = env.ADMIN_ENTRY_SHA256?.trim();
  const secret = env.NEXTAUTH_SECRET?.trim();
  if (!secret || !digest || !/^[a-f0-9]{64}$/.test(digest)) return null;
  return createHmac("sha256", secret).update(`competence:entry:v1:${digest}:${expires}`).digest("hex");
}

// This cookie opens the sign-in form only. It never authenticates a user.
export function issueLoginPageTicket(env = settings(), now = Date.now()) {
  const expires = Math.floor(now / 1000) + ENTRY_SECONDS;
  const mac = signature(expires, env);
  return mac ? `${expires}.${mac}` : null;
}

// Retain the key check for previously distributed fragment links.
export function issueEntry(key: string, env = settings(), now = Date.now()) {
  if (!/^[a-f0-9]{64}$/.test(key)) return null;
  const ticket = issueLoginPageTicket(env, now);
  if (!ticket) return null;
  const digest = createHash("sha256").update(key).digest("hex");
  if (!timingSafeEqual(Buffer.from(digest), Buffer.from(env.ADMIN_ENTRY_SHA256!.trim()))) return null;
  return ticket;
}

export function validEntry(value: string | undefined, env = settings(), now = Date.now()) {
  const parts = value?.match(/^(\d{10})\.([a-f0-9]{64})$/);
  if (!parts || Number(parts[1]) * 1000 <= now) return false;
  const mac = signature(Number(parts[1]), env);
  return !!mac && timingSafeEqual(Buffer.from(mac), Buffer.from(parts[2]));
}

export function entryFromHeader(header?: string | null) {
  return header?.split(";").map(part => part.trim()).find(part => part.startsWith(ENTRY_COOKIE + "="))?.slice(ENTRY_COOKIE.length + 1);
}

export function privatePath(path: string) {
  return /^\/(?:api\/)?admin(?:\/|$)/i.test(path);
}
