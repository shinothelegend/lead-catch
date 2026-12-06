// Starts "Continue with Google" (OAuth 2.0 authorization code flow with a state check).
import { origin, setCookie, nonce, sendError, httpError } from "../_lib.js";

export default function handler(req, res) {
  try {
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) throw httpError(503, "Setup required: GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET");
    const state = nonce();
    setCookie(res, "catchy_oauth_state", state, 600);
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.search = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID,
      redirect_uri: `${origin(req)}/api/auth/callback`,
      response_type: "code",
      scope: "openid email profile",
      state,
      prompt: "select_account",
    }).toString();
    res.statusCode = 302;
    res.setHeader("Location", url.toString());
    res.end();
  } catch (error) {
    sendError(res, error);
  }
}
