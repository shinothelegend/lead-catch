// Who is signed in (from the signed session cookie). POST signs out.
import { session, setCookie } from "./_lib.js";

export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "POST") {
    setCookie(res, "catchy_session", "", 0);
    return res.status(200).json({ signedIn: false });
  }
  const user = session(req);
  const configured = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.SESSION_SECRET);
  res.status(200).json(
    user
      ? { signedIn: true, googleConfigured: configured, sharedGemini: Boolean(process.env.GEMINI_API_KEY), user: { id: `g_${user.sub}`, name: user.name, email: user.email, picture: user.picture } }
      : { signedIn: false, googleConfigured: configured, sharedGemini: Boolean(process.env.GEMINI_API_KEY) }
  );
}
