const { configured, isSignedIn, noStore, totpRequired } = require("../../lib/auth");

module.exports = function handler(req, res) {
  noStore(res);
  return res.status(200).json({ signedIn: isSignedIn(req), configured: configured(), totp: totpRequired() });
};
