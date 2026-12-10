// Owner-only helper for turning on authenticator-app codes.
// GET  -> a fresh secret and otpauth:// link (nothing is stored)
// POST {secret, code} -> checks the app was set up correctly
const { isSignedIn, noStore, totpRequired, checkTotp, newTotpSecret } = require("../../lib/auth");

module.exports = function handler(req, res) {
  noStore(res);
  if (!isSignedIn(req)) return res.status(401).json({ error: "Sign in required." });
  if (req.method === "GET") {
    const secret = newTotpSecret();
    const uri = "otpauth://totp/" + encodeURIComponent("anirbande.com:owner") + "?secret=" + secret + "&issuer=anirbande.com&digits=6&period=30";
    return res.status(200).json({ enabled: totpRequired(), secret, uri });
  }
  if (req.method === "POST") {
    let body = req.body; if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
    const secret = body && typeof body.secret === "string" ? body.secret : "";
    if (!/^[A-Z2-7]{32}$/.test(secret)) return res.status(400).json({ error: "Invalid key." });
    return res.status(200).json({ ok: checkTotp(body.code, secret) });
  }
  res.setHeader("Allow", "GET, POST");
  return res.status(405).json({ error: "Method not allowed." });
};
