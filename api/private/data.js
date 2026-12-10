const { isSignedIn, noStore } = require("../../lib/auth");
const { loadDataset } = require("../../lib/private-data");

module.exports = function handler(req, res) {
  noStore(res);
  if (req.method !== "GET") { res.setHeader("Allow", "GET"); return res.status(405).json({ error: "Method not allowed." }); }
  if (!isSignedIn(req)) return res.status(401).json({ error: "Sign in required." });
  const name = req.query?.name;
  if (typeof name !== "string" || !/^[a-z0-9-]{1,60}$/.test(name)) return res.status(400).json({ error: "Invalid dataset." });
  try {
    const data = loadDataset(name);
    if (!data) return res.status(404).json({ error: "Not found." });
    return res.status(200).json(data);
  } catch {
    return res.status(503).json({ error: "Private data unavailable." });
  }
};
