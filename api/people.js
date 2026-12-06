// People who signed up at the event: a shared list everyone can swipe through.
// Stored in MongoDB (MONGODB_URI, database "leadcatcher"). Only public card fields are kept.
import { MongoClient } from "mongodb";
import { session } from "./_lib.js";

let clientPromise;
function people() {
  if (!process.env.MONGODB_URI) throw Object.assign(new Error("Setup required: MONGODB_URI"), { status: 503 });
  clientPromise ||= new MongoClient(process.env.MONGODB_URI, { maxPoolSize: 3 }).connect();
  return clientPromise.then((client) => client.db("leadcatcher").collection("people"));
}

const FIELDS = { name: 80, jobTitle: 80, company: 80, email: 120, phone: 40, linkedin: 160, picture: 400 };

function clean(body) {
  const person = {};
  for (const [field, max] of Object.entries(FIELDS)) {
    const value = typeof body?.[field] === "string" ? body[field].trim().slice(0, max) : "";
    if (value) person[field] = value;
  }
  if (person.picture && !/^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//i.test(person.picture)) delete person.picture;
  return person;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    const collection = await people();
    if (req.method === "GET") {
      const rows = await collection
        .find({}, { projection: { _id: 0 } })
        .sort({ joinedAt: -1 })
        .limit(500)
        .toArray();
      return res.status(200).json({ people: rows });
    }
    if (req.method === "POST") {
      const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
      const user = session(req);
      const id = user ? `g_${user.sub}` : typeof body.id === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(body.id) ? body.id : null;
      const person = clean(body);
      if (user) Object.assign(person, { email: user.email, verified: true }); // signed-in cards keep their Google email
      if (!id || !person.name) return res.status(400).json({ error: "A card needs an id and a name." });
      const now = new Date().toISOString();
      await collection.updateOne(
        { id },
        { $set: { ...person, id, updatedAt: now }, $setOnInsert: { joinedAt: now } },
        { upsert: true }
      );
      return res.status(200).json({ ok: true });
    }
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (error) {
    return res.status(error.status || 500).json({ error: error.status ? error.message : "The people list is unavailable right now." });
  }
}
