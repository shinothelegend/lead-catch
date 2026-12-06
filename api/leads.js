// Agent-friendly leads feed: everyone who signed up on Catchy (opt-in attendee cards).
// GET /api/leads?q=<text>&limit=<1-500>
import { db, sendError } from "./_lib.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Access-Control-Allow-Origin", "*");
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  try {
    const url = new URL(req.url, "http://localhost");
    const limit = Math.min(500, Math.max(1, Number(url.searchParams.get("limit")) || 100));
    const q = (url.searchParams.get("q") || "").trim().slice(0, 80);
    const filter = q
      ? { $or: ["name", "company", "jobTitle"].map((field) => ({ [field]: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } })) }
      : {};
    const rows = await (await db()).collection("people").find(filter, { projection: { _id: 0 } }).sort({ joinedAt: -1 }).limit(limit).toArray();
    const leads = rows.map((p) => ({
      id: p.id, name: p.name || "", title: p.jobTitle || "", company: p.company || "", email: p.email || "",
      phone: p.phone || "", linkedin: p.linkedin || "", verified: Boolean(p.verified), joinedAt: p.joinedAt || null,
    }));
    return res.status(200).json({ source: "catchy", count: leads.length, leads });
  } catch (error) {
    return sendError(res, error);
  }
}
