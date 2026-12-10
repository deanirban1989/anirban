// Called once a day by Vercel Cron (see vercel.json) so the Supabase project
// behind My Views never pauses for inactivity.
const { getArticles } = require("../lib/site-articles");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    const articles = await getArticles();
    return res.status(200).json({ ok: true, articles: articles.length, at: new Date().toISOString() });
  } catch {
    return res.status(503).json({ ok: false });
  }
};
