// Google sends the user back here: check state, exchange the code, keep a signed session cookie,
// and list the person (name, email, photo) for the event's "people here" swipe.
import { origin, cookies, setCookie, seal, db } from "../_lib.js";

function back(res, query) {
  res.statusCode = 302;
  res.setHeader("Location", `/?${query}`);
  res.end();
}

export default async function handler(req, res) {
  const url = new URL(req.url, origin(req));
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  setCookie(res, "catchy_oauth_state", "", 0);
  if (url.searchParams.get("error")) return back(res, "signin=cancelled");
  if (!code || !state || state !== cookies(req).catchy_oauth_state) return back(res, "signin=failed");
  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: `${origin(req)}/api/auth/callback`,
        grant_type: "authorization_code",
      }),
    });
    const tokens = await tokenResponse.json();
    if (!tokenResponse.ok || !tokens.id_token) return back(res, "signin=failed");
    // The ID token came straight from Google's token endpoint over TLS for our client.
    const claims = JSON.parse(Buffer.from(tokens.id_token.split(".")[1], "base64url").toString());
    if (claims.aud !== process.env.GOOGLE_CLIENT_ID || !/accounts\.google\.com$/.test(claims.iss) || !claims.email_verified)
      return back(res, "signin=failed");
    const user = { sub: claims.sub, name: claims.name || "", email: claims.email, picture: claims.picture || "" };
    const now = new Date().toISOString();
    await (await db()).collection("people").updateOne(
      { id: `g_${claims.sub}` },
      { $set: { id: `g_${claims.sub}`, name: user.name, email: user.email, picture: user.picture, verified: true, updatedAt: now }, $setOnInsert: { joinedAt: now } },
      { upsert: true }
    );
    setCookie(res, "catchy_session", seal({ ...user, exp: Date.now() + 30 * 864e5 }), 30 * 86400);
    return back(res, "signin=ok");
  } catch {
    return back(res, "signin=failed");
  }
}
