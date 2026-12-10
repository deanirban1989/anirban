// Owner-only sign-in for the private part of the site.
// The password is PRIVATE_PASSWORD, or ADMIN_SECRET when that is not set.
// Sessions are HMAC-signed cookies. The signing key is SESSION_SECRET if set,
// otherwise it is derived from the password, so changing the password signs everyone out.
const crypto = require("crypto");

const COOKIE = "ad_session";
const HINT = "ad_signed_in";
const MAX_AGE = 60 * 60 * 24 * 14; // 14 days

const password = () => process.env.PRIVATE_PASSWORD || process.env.ADMIN_SECRET || "";
const secret = () => process.env.SESSION_SECRET ||
  (password() ? crypto.createHmac("sha256", password()).update("anirbande.com session v1").digest("hex") : "");
const configured = () => Boolean(password() && secret());

// ---- Authenticator app codes (RFC 6238, 30 s, 6 digits) ----
// Turned on by setting TOTP_SECRET (base32) in Vercel. Setup page: /me/ -> "Two-step sign-in".
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const totpSecret = () => (process.env.TOTP_SECRET || "").replace(/[\s=]/g, "").toUpperCase();
const totpRequired = () => Boolean(totpSecret());

function base32Decode(str) {
  let bits = 0, value = 0; const out = [];
  for (const ch of str) {
    const i = B32.indexOf(ch); if (i < 0) throw new Error("bad base32");
    value = (value << 5) | i; bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}

function base32Encode(buf) {
  let bits = 0, value = 0, out = "";
  for (const byte of buf) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

function totpAt(secretB32, counter) {
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac("sha1", base32Decode(secretB32)).update(msg).digest();
  const o = h[h.length - 1] & 15;
  const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1e6).padStart(6, "0");
}

function checkTotp(code, secretB32 = totpSecret()) {
  if (!secretB32 || typeof code !== "string" || !/^\d{6}$/.test(code.trim())) return false;
  const now = Math.floor(Date.now() / 1000 / 30);
  let ok = false;
  for (const d of [-1, 0, 1]) if (safeEqual(totpAt(secretB32, now + d), code.trim())) ok = true;
  return ok;
}

function newTotpSecret() { return base32Encode(crypto.randomBytes(20)); }

function safeEqual(a, b) {
  const x = crypto.createHash("sha256").update(String(a)).digest();
  const y = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
}

function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const mac = crypto.createHmac("sha256", secret()).update(body).digest("base64url");
  return body + "." + mac;
}

function readCookie(req, name) {
  const raw = req.headers?.cookie || "";
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

function isSignedIn(req) {
  if (!configured()) return false;
  const token = readCookie(req, COOKIE);
  if (!token || !token.includes(".")) return false;
  const [body, mac] = token.split(".");
  const expected = crypto.createHmac("sha256", secret()).update(body).digest("base64url");
  if (!safeEqual(mac, expected)) return false;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString());
    return data.sub === "owner" && typeof data.exp === "number" && data.exp > Date.now() / 1000;
  } catch { return false; }
}

function sessionCookies(signedIn) {
  const age = signedIn ? MAX_AGE : 0;
  const token = signedIn ? sign({ sub: "owner", exp: Math.floor(Date.now() / 1000) + MAX_AGE }) : "";
  return [
    `${COOKIE}=${token}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`,
    `${HINT}=${signedIn ? "1" : ""}; Path=/; Max-Age=${age}; Secure; SameSite=Strict`
  ];
}

function noStore(res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
}

module.exports = { configured, isSignedIn, password, safeEqual, sessionCookies, noStore, totpRequired, checkTotp, newTotpSecret, totpAt };
