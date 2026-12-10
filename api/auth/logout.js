const { sessionCookies, noStore } = require("../../lib/auth");

module.exports = function handler(req, res) {
  noStore(res);
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ error: "Method not allowed." }); }
  res.setHeader("Set-Cookie", sessionCookies(false));
  return res.status(200).json({ signedIn: false });
};
