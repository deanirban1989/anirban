const { configured, password, safeEqual, sessionCookies, noStore } = require("../../lib/auth");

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
  if (!attempt || !safeEqual(attempt, password())) {
    await wait(800); // slow down guessing
    return res.status(401).json({ error: "Incorrect password." });
  }
  res.setHeader("Set-Cookie", sessionCookies(true));
  return res.status(200).json({ signedIn: true });
};
