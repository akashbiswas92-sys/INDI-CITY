/* Who is asking: the player's Supabase login (the access token the game sends as
   "Authorization: Bearer …"). Checked here, without asking Supabase each time:
   - SUPABASE_JWT_SECRET set: the project's (legacy) shared secret, HS256;
   - else the project's public signing keys, SUPABASE_URL/auth/v1/.well-known/jwks.json. */
import { createRemoteJWKSet, jwtVerify } from "jose";

export function makeAuth({ supabaseUrl, jwtSecret, audience = "authenticated" }) {
  const secret = jwtSecret ? new TextEncoder().encode(jwtSecret) : null;
  const jwks = !secret && supabaseUrl ? createRemoteJWKSet(new URL(supabaseUrl.replace(/\/+$/, "") + "/auth/v1/.well-known/jwks.json")) : null;
  if (!secret && !jwks) throw new Error("Set SUPABASE_URL (or SUPABASE_JWT_SECRET) so the server can check players' logins");
  const issuer = supabaseUrl ? supabaseUrl.replace(/\/+$/, "") + "/auth/v1" : undefined;
  return async function who(req) {
    const h = req.headers.authorization || "";
    const m = /^Bearer\s+(.+)$/i.exec(h);
    if (!m) return null;
    try {
      const { payload } = await jwtVerify(m[1], secret || jwks, { audience, ...(issuer ? { issuer } : {}) });
      if (!payload.sub || payload.role === "anon") return null;
      // 🛠 admin: app_metadata.role, which only the project's owner can set (ONLINE.md "Admin account")
      const admin = !!(payload.app_metadata && payload.app_metadata.role === "admin");
      return { id: String(payload.sub), email: payload.email ? String(payload.email) : "", admin };
    } catch (e) {
      return null;
    }
  };
}
