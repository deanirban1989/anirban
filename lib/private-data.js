// Private datasets never live in this repo (it is public).
// Each one is a JSON string in a sensitive Vercel environment variable named
// PRIVATE_DATASET_<NAME>, e.g. zerodha-returns -> PRIVATE_DATASET_ZERODHA_RETURNS.
// To add one: create that variable in Vercel, then add a page under /me/ and list it in js/private.js.
function envName(name) {
  return "PRIVATE_DATASET_" + name.toUpperCase().replace(/-/g, "_");
}

function loadDataset(name) {
  const raw = process.env[envName(name)];
  if (!raw) return null;
  return JSON.parse(raw);
}

module.exports = { loadDataset, envName };
