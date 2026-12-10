const { configured, password, safeEqual, sessionCookies, noStore, totpRequired, checkTotp } = require("../../lib/auth");

const { clientKey, isLockedOut, recordFailure } = require("../../lib/lockout");
const crypto = require("crypto");

const wait = ms => new Promise(r => setTimeout(r, ms));

module.exports = async function handler(req, res) {
  noStore(res);
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ error: "Method not allowed." }); }
  if (!configured()) return res.status(503).json({ error: "Private area is not set up yet." });
  // Same-origin only: the form posts from this site.
  const origin = req.headers.origin;
  if (origin && new URL(origin).host !== req.headers.host) return res.status(403).json({ error: "Forbidden." });
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  const attempt = body && typeof body.password === "string" ? body.password : "";
  // Salt for IP hashes, derived from the password so it is never stored anywhere.
  const salt = crypto.createHash("sha256").update("lockout:" + password()).digest("hex");
  const key = clientKey(req, salt);
  if (await isLockedOut(key)) {
    res.setHeader("Retry-After", "900");
    return res.status(429).json({ error: "Too many attempts. Try again in 15 minutes." });
  }
  const passwordOk = Boolean(attempt) && safeEqual(attempt, password());
  const codeOk = !totpRequired() || checkTotp(body && body.code);
  if (!passwordOk || !codeOk) {
    await Promise.all([recordFailure(key), wait(800)]); // count it and slow down guessing
    return res.status(401).json({ error: totpRequired() ? "Incorrect password or code." : "Incorrect password." });
  }
  res.setHeader("Set-Cookie", sessionCookies(true));
  return res.status(200).json({ signedIn: true });
};
