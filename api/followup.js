// Writes an AI follow-up {subject, message} with the server's keys: Gemini first, Claude Haiku if Gemini is unavailable.
import { db, httpError, sendError, readJson } from "./_lib.js";

const DAILY_TOTAL = 800, DAILY_PER_IP = 80;

async function spend(ip) {
  const usage = (await db()).collection("usage");
  const day = new Date().toISOString().slice(0, 10);
  const total = await usage.findOneAndUpdate({ _id: `followup:${day}` }, { $inc: { n: 1 } }, { upsert: true, returnDocument: "after" });
  const mine = await usage.findOneAndUpdate({ _id: `followup:${day}:${ip}` }, { $inc: { n: 1 } }, { upsert: true, returnDocument: "after" });
  if (total.n > DAILY_TOTAL || mine.n > DAILY_PER_IP) throw httpError(429, "Today's shared AI follow-ups are used up. Add your own Gemini key in Settings.");
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const { prompt } = readJson(req);
    if (typeof prompt !== "string" || prompt.length < 20 || prompt.length > 6000) throw httpError(400, "Send a prompt (20-6000 characters).");
    await spend(String(req.headers["x-forwarded-for"] || "unknown").split(",")[0].trim());
    let out = null, gemini = "";
    if (process.env.GEMINI_API_KEY) {
      const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json",
          responseSchema: { type: "OBJECT", required: ["subject", "message"], properties: { subject: { type: "STRING" }, message: { type: "STRING" } } } } }),
      });
      const p = await r.json().catch(() => ({}));
      const text = p?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (r.ok && text) out = JSON.parse(text); else gemini = `Gemini ${r.status}`;
    }
    if (!out && process.env.ANTHROPIC_API_KEY) {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5", max_tokens: 700,
          messages: [{ role: "user", content: `${prompt}\n\nReply with only one JSON object: {"subject": "...", "message": "..."}` }] }),
      });
      const p = await r.json().catch(() => ({}));
      const text = p?.content?.find((c) => c.type === "text")?.text || "";
      const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
      if (!r.ok || !json) throw httpError(502, `Follow-up failed (${gemini || "Gemini off"}; Claude ${r.status}).`);
      out = JSON.parse(json);
    }
    if (!out) throw httpError(503, "Setup required: no shared AI key. Add your own Gemini key in Settings.");
    return res.status(200).json({ subject: String(out.subject || ""), message: String(out.message || "") });
  } catch (error) {
    return sendError(res, error);
  }
}
