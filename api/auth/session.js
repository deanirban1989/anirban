const { configured, isSignedIn, noStore } = require("../../lib/auth");

module.exports = function handler(req, res) {
  noStore(res);
  return res.status(200).json({ signedIn: isSignedIn(req), configured: configured() });
};
