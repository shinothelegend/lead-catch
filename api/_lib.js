// Shared server helpers for Catchy's Vercel functions.
import { MongoClient } from "mongodb";
import { createHmac, timingSafeEqual, randomBytes } from "node:crypto";

let clientPromise;
export function db() {
  if (!process.env.MONGODB_URI) throw httpError(503, "Setup required: MONGODB_URI");
  clientPromise ||= new MongoClient(process.env.MONGODB_URI, { maxPoolSize: 3 }).connect();
  return clientPromise.then((client) => client.db("leadcatcher"));
}

export function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

export function sendError(res, error) {
  const status = error.status || 500;
  res.status(status).json({ error: error.status ? error.message : "Something went wrong on the server." });
}

export function readJson(req) {
  if (req.body && typeof req.body === "object") return req.body;
  try { return JSON.parse(req.body || "{}"); } catch { throw httpError(400, "Invalid JSON body"); }
}

export function origin(req) {
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const proto = req.headers["x-forwarded-proto"] || "https";
  return `${proto}://${host}`;
}

// Session cookie: base64url(JSON) + "." + HMAC-SHA256, keyed by SESSION_SECRET.
function secret() {
  if (!process.env.SESSION_SECRET) throw httpError(503, "Setup required: SESSION_SECRET");
  return process.env.SESSION_SECRET;
}
function sign(value) {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}
export function seal(data) {
  const body = Buffer.from(JSON.stringify(data)).toString("base64url");
  return `${body}.${sign(body)}`;
}
export function unseal(token) {
  if (!token || !token.includes(".")) return null;
  const [body, mac] = token.split(".");
  const expected = Buffer.from(sign(body));
  const given = Buffer.from(mac || "");
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const data = JSON.parse(Buffer.from(body, "base64url").toString());
  return data.exp && data.exp > Date.now() ? data : null;
}
export function cookies(req) {
  return Object.fromEntries(
    String(req.headers.cookie || "").split(";").map((c) => c.trim().split("=")).filter(([k]) => k).map(([k, ...v]) => [k, decodeURIComponent(v.join("="))])
  );
}
export function setCookie(res, name, value, maxAgeSeconds) {
  const prev = res.getHeader("Set-Cookie") || [];
  const list = Array.isArray(prev) ? prev : [prev];
  list.push(`${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSeconds}`);
  res.setHeader("Set-Cookie", list);
}
export const nonce = () => randomBytes(16).toString("base64url");
export function session(req) {
  try { return unseal(cookies(req).catchy_session); } catch { return null; }
}
