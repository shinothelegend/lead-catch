// "Ask Saqr": a tool-calling lead agent built with the Vercel AI SDK (Gemini 2.5 Flash).
// POST { messages: [{role, content}], leads: [...the phone's saved leads] } → { text, steps: [{tool, input, output}] }
import { generateText, tool, stepCountIs } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { z } from "zod";
import { db, httpError, sendError, readJson } from "./_lib.js";

const CARD = ["name", "nameArabic", "jobTitle", "company", "email", "phone", "linkedin", "tag", "notes", "createdAt"];

async function spend(ip) {
  const usage = (await db()).collection("usage");
  const day = new Date().toISOString().slice(0, 10);
  const mine = await usage.findOneAndUpdate({ _id: `agent:${day}:${ip}` }, { $inc: { n: 1 } }, { upsert: true, returnDocument: "after" });
  if (mine.n > 100) throw httpError(429, "Saqr needs a rest: today's agent limit for this device is used up.");
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    if (!process.env.GEMINI_API_KEY) throw httpError(503, "Setup required: GEMINI_API_KEY");
    const body = readJson(req);
    const messages = (Array.isArray(body.messages) ? body.messages : [])
      .filter((m) => ["user", "assistant"].includes(m?.role) && typeof m.content === "string")
      .slice(-12)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
    if (!messages.length || messages.at(-1).role !== "user") throw httpError(400, "Send at least one user message.");
    const myLeads = (Array.isArray(body.leads) ? body.leads : []).slice(0, 300).map((lead) =>
      Object.fromEntries(CARD.map((k) => [k, typeof lead?.[k] === "string" ? lead[k].slice(0, 300) : ""]).concat([["id", String(lead?.id || "")]]))
    );
    await spend(String(req.headers["x-forwarded-for"] || "unknown").split(",")[0].trim());

    const google = createGoogleGenerativeAI({ apiKey: process.env.GEMINI_API_KEY });
    const result = await generateText({
      model: google("gemini-2.5-flash"),
      system: [
        "You are Saqr, the hyper-energetic falcon inside Catchy, a lead-catching app at GITEX Dubai.",
        "Help the user work their leads: find people, rank them, and write short follow-ups.",
        "Always use tools for facts. Never invent people, companies, emails or numbers.",
        "my_leads = the business cards this user saved on their phone. search_people = attendees who signed up on Catchy.",
        "Keep replies short and punchy. Reply in the user's language.",
      ].join(" "),
      messages,
      tools: {
        my_leads: tool({
          description: "List or search the leads saved on this user's phone (name, title, company, tag Hot/Warm/Cold, notes).",
          inputSchema: z.object({
            query: z.string().optional().describe("Text to match in name, company, title or notes"),
            tag: z.enum(["Hot", "Warm", "Cold"]).optional(),
          }),
          execute: async ({ query, tag }) => {
            const q = (query || "").toLowerCase();
            const rows = myLeads.filter((l) => (!tag || l.tag === tag) &&
              (!q || [l.name, l.nameArabic, l.company, l.jobTitle, l.notes].join(" ").toLowerCase().includes(q)));
            return { count: rows.length, leads: rows.slice(0, 25) };
          },
        }),
        search_people: tool({
          description: "Search attendees who signed up on Catchy (opt-in cards) by name, company or title.",
          inputSchema: z.object({ query: z.string().optional(), limit: z.number().int().min(1).max(25).optional() }),
          execute: async ({ query, limit }) => {
            const safe = (query || "").trim().slice(0, 60).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const filter = safe ? { $or: ["name", "company", "jobTitle"].map((f) => ({ [f]: { $regex: safe, $options: "i" } })) } : {};
            const rows = await (await db()).collection("people")
              .find(filter, { projection: { _id: 0, id: 1, name: 1, jobTitle: 1, company: 1, email: 1, linkedin: 1, verified: 1 } })
              .sort({ joinedAt: -1 }).limit(limit || 10).toArray();
            return { count: rows.length, people: rows };
          },
        }),
        lead_stats: tool({
          description: "Counts of the user's saved leads by Hot/Warm/Cold and by company.",
          inputSchema: z.object({}),
          execute: async () => {
            const byTag = { Hot: 0, Warm: 0, Cold: 0 };
            const byCompany = {};
            for (const l of myLeads) {
              if (byTag[l.tag] !== undefined) byTag[l.tag] += 1;
              if (l.company) byCompany[l.company] = (byCompany[l.company] || 0) + 1;
            }
            return { total: myLeads.length, byTag, topCompanies: Object.entries(byCompany).sort((a, b) => b[1] - a[1]).slice(0, 5) };
          },
        }),
      },
      stopWhen: stepCountIs(5),
    });

    const steps = result.steps.flatMap((step) =>
      (step.toolResults || []).map((r) => ({ tool: r.toolName, input: r.input ?? r.args ?? {}, output: r.output ?? r.result ?? null }))
    );
    return res.status(200).json({ text: result.text, steps });
  } catch (error) {
    return sendError(res, error);
  }
}
