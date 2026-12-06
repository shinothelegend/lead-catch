// Reads a business-card photo with Gemini using the event's server key (GEMINI_API_KEY).
// The key never reaches the browser. A daily cap protects the demo budget.
import { db, httpError, sendError, readJson } from "./_lib.js";

const MODEL = "gemini-2.5-flash";
const DAILY_TOTAL = Number(process.env.EXTRACT_DAILY_TOTAL || 800);
const DAILY_PER_IP = Number(process.env.EXTRACT_DAILY_PER_IP || 60);
const FIELDS = ["name", "nameArabic", "jobTitle", "company", "email", "phone", "website", "linkedin", "address", "language"];

export const config = { api: { bodyParser: { sizeLimit: "2mb" } } };

async function spend(ip) {
  const usage = (await db()).collection("usage");
  const day = new Date().toISOString().slice(0, 10);
  const total = await usage.findOneAndUpdate({ _id: `total:${day}` }, { $inc: { n: 1 } }, { upsert: true, returnDocument: "after" });
  const mine = await usage.findOneAndUpdate({ _id: `ip:${day}:${ip}` }, { $inc: { n: 1 } }, { upsert: true, returnDocument: "after" });
  if (total.n > DAILY_TOTAL) throw httpError(429, "Today's shared AI scans are used up. Add your own Gemini key in Settings to keep scanning.");
  if (mine.n > DAILY_PER_IP) throw httpError(429, "You've hit today's scan limit on the shared key. Add your own Gemini key in Settings.");
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    if (!process.env.GEMINI_API_KEY) throw httpError(503, "Setup required: the shared Gemini key isn't configured. Add your own key in Settings.");
    const { image } = readJson(req);
    if (typeof image !== "string" || image.length < 100 || image.length > 2_000_000 || !/^[A-Za-z0-9+/=]+$/.test(image))
      throw httpError(400, "Send the card as a base64 JPEG (max ~1.5 MB).");
    const ip = String(req.headers["x-forwarded-for"] || "unknown").split(",")[0].trim();
    await spend(ip);

    const prompt = [
      "Extract all contact details from this business card image.",
      "Support English, Arabic, and bilingual Arabic/English cards.",
      'If a name appears in Latin script, put it in "name". If a name appears in Arabic script, put it in "nameArabic".',
      'Format phone numbers in international format (e.g. "+971501234567").',
      'Use an empty string "" for any field that is not present on the card.',
      "NEVER invent, guess, or fabricate any information not clearly visible on the card.",
    ].join(" ");
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: "image/jpeg", data: image } }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: { type: "OBJECT", required: FIELDS, properties: Object.fromEntries(FIELDS.map((f) => [f, { type: "STRING" }])) },
        },
      }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw httpError(502, `Gemini error (${response.status}): ${payload?.error?.status || "request failed"}`);
    const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw httpError(502, "Gemini returned no card data.");
    const card = JSON.parse(text);
    return res.status(200).json(Object.fromEntries(FIELDS.map((f) => [f, typeof card[f] === "string" ? card[f] : ""])));
  } catch (error) {
    return sendError(res, error);
  }
}
