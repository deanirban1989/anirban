// Blocks an IP after 5 failed sign-ins in 15 minutes.
// Counts live in Supabase (signin_failures, via two security-definer functions).
// If the database can't be reached, sign-in still works (slowed down) rather than locking the owner out.
const crypto = require("crypto");

const LIMIT = 5;

function clientKey(req, salt) {
  const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  const ip = fwd || req.headers["x-real-ip"] || req.socket?.remoteAddress || "unknown";
  return crypto.createHmac("sha256", salt).update("signin:" + ip).digest("hex");
}

async function rpc(fn, key) {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return null;
  try {
    const r = await fetch(new URL("/rest/v1/rpc/" + fn, SUPABASE_URL), {
      method: "POST",
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ p_key: key }),
      signal: AbortSignal.timeout(3000)
    });
    if (!r.ok) return null;
    const n = await r.json();
    return typeof n === "number" ? n : null;
  } catch { return null; }
}

const isLockedOut = async key => ((await rpc("signin_failure_count", key)) ?? 0) >= LIMIT;
const recordFailure = key => rpc("signin_failure_record", key);

module.exports = { clientKey, isLockedOut, recordFailure, LIMIT };
