(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const page = document.body.dataset.page || "";
  const main = $("pageContent");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Private pages. Add an entry here when you add a page under /me/.
  const PAGES = [
    { href: "/me/investments/", title: "Investment returns", text: "Zerodha results by year, with fees and charges." }
  ];

  const json = (url, opts) => fetch(url, { credentials: "same-origin", cache: "no-store", ...opts })
    .then(async r => ({ ok: r.ok, status: r.status, body: await r.json().catch(() => ({})) }));

  function intro(title, lead) {
    return `<header class="page-intro"><p class="kicker">Private</p><h1>${esc(title)}</h1>${lead ? `<p class="lead">${esc(lead)}</p>` : ""}</header>`;
  }

  function renderLogin(configured, totp) {
    main.innerHTML = intro("Sign in", "This part of the site is only for me.") + `
      <form class="private-login" id="loginForm">
        <label for="pw">Password</label>
        <input id="pw" name="password" type="password" autocomplete="current-password" required ${configured ? "" : "disabled"}>
        ${totp ? `<label for="code">Code from your authenticator app</label>
        <input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required>` : ""}
        <button class="button-primary" type="submit" ${configured ? "" : "disabled"}>Sign in</button>
        <p class="login-msg" id="loginMsg" role="status">${configured ? "" : "Sign-in isn't set up on this deployment yet."}</p>
      </form>`;
    const form = $("loginForm");
    form.addEventListener("submit", async e => {
      e.preventDefault();
      const btn = form.querySelector("button");
      btn.disabled = true; $("loginMsg").textContent = "Signing in…";
      const r = await json("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: $("pw").value, code: $("code") ? $("code").value : undefined }) });
      if (r.ok) return location.reload();
      $("loginMsg").textContent = r.body.error || "Sign-in failed.";
      btn.disabled = false; $("pw").select();
    });
    $("pw").focus();
  }

  function signOutButton() {
    return `<button class="button-secondary signout" id="signOut" type="button">Sign out</button>`;
  }
  function wireSignOut() {
    const b = $("signOut");
    if (b) b.onclick = async () => { await json("/api/auth/logout", { method: "POST" }); location.href = "/"; };
  }

  function renderHome(totp) {
    main.innerHTML = intro("Private", "Pages only I can see.") + `
      <section class="private-grid">${PAGES.map(p => `
        <a class="work-card project-link" href="${p.href}"><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p><span class="text-link">Open</span></a>`).join("")}
      </section>
      <section class="chart-card security-card" id="twoStep">
        <h2>Two-step sign-in</h2>
        ${totp ? `<p class="chart-sub"><span class="status-on">✓ On.</span> Signing in needs your password and a code from your authenticator app.</p>`
               : `<p class="chart-sub"><span class="status-off">Off.</span> Add a code from an authenticator app (Google Authenticator, 1Password, Authy) so a password alone can't open this area.</p>
                  <button class="button-primary" id="startTotp" type="button">Set up</button>`}
      </section>${signOutButton()}`;
    wireSignOut();
    const start = $("startTotp");
    if (start) start.onclick = startTotpSetup;
  }

  async function startTotpSetup() {
    const box = $("twoStep");
    const r = await json("/api/auth/totp-setup");
    if (!r.ok) { box.insertAdjacentHTML("beforeend", `<p class="login-msg">Couldn't start setup.</p>`); return; }
    const { secret, uri } = r.body;
    const pretty = secret.match(/.{1,4}/g).join(" ");
    box.innerHTML = `<h2>Two-step sign-in</h2>
      <ol class="setup-steps">
        <li><p><strong>Add this site to your authenticator app.</strong> On this phone, tap the button. Otherwise, choose "enter a setup key" in the app and type the key.</p>
          <a class="button-secondary" href="${esc(uri)}">Open in authenticator app</a>
          <p class="setup-key"><span>Setup key</span><code id="totpKey">${esc(pretty)}</code><button type="button" class="copy-btn" id="copyKey">Copy</button></p></li>
        <li><p><strong>Enter the 6-digit code the app shows</strong> to confirm it's working.</p>
          <form id="totpCheck" class="inline-form"><input id="totpCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required><button class="button-primary" type="submit">Check</button></form>
          <p class="login-msg" id="totpMsg" role="status"></p></li>
        <li id="finalStep" hidden><p><strong>Turn it on in Vercel.</strong> Open your project → Settings → Environment Variables. Add <code>TOTP_SECRET</code> for Production with the setup key above as its value, mark it Sensitive, then redeploy. From then on, signing in asks for a code.</p></li>
      </ol>
      <p class="chart-note">Keep the setup key somewhere safe, like your password manager. It is shown only here and isn't stored until you add it in Vercel.</p>`;
    $("copyKey").onclick = () => navigator.clipboard?.writeText(secret).then(() => { $("copyKey").textContent = "Copied"; });
    $("totpCheck").addEventListener("submit", async e => {
      e.preventDefault();
      const v = await json("/api/auth/totp-setup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ secret, code: $("totpCode").value }) });
      if (v.ok && v.body.ok) { $("totpMsg").textContent = "✓ The code matches. One last step:"; $("finalStep").hidden = false; }
      else $("totpMsg").textContent = "That code doesn't match. Check the app's clock and try the newest code.";
    });
  }

  // ---------- Investment returns ----------
  const inr = n => (n < 0 ? "−" : "") + "₹" + Math.abs(Math.round(n)).toLocaleString("en-IN");
  const short = n => {
    const a = Math.abs(n), sign = n < 0 ? "−" : "";
    if (a >= 1e7) return sign + "₹" + (a / 1e7).toFixed(2) + " Cr";
    if (a >= 1e5) return sign + "₹" + (a / 1e5).toFixed(1) + "L";
    if (a >= 1e3) return sign + "₹" + (a / 1e3).toFixed(1) + "k";
    return sign + "₹" + Math.round(a);
  };
  const pct = n => (n * 100).toFixed(1) + "%";

  // Categorical slots in fixed order (validated default palette); diverging blue/red for gain/loss.
  const C = { blue: "#257de0", orange: "#f47230", aqua: "#00b894", yellow: "#f2a600", magenta: "#ee7fac", gain: "#257de0", loss: "#ec4647" };

  function niceStep(range) {
    const raw = range / 4, mag = 10 ** Math.floor(Math.log10(raw)), f = raw / mag;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag;
  }

  // Vertical bar chart. series: [{name, color?, colorFn?, values}]; stacked or grouped.
  function barChart({ id, categories, series, stacked = false, labels = false, label }) {
    const W = 720, H = 300, m = { t: 22, r: 8, b: 30, l: 62 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    let lo = 0, hi = 0;
    categories.forEach((_, i) => {
      if (stacked) { let p = 0, n = 0; series.forEach(s => { const v = s.values[i]; v >= 0 ? p += v : n += v; }); hi = Math.max(hi, p); lo = Math.min(lo, n); }
      else series.forEach(s => { hi = Math.max(hi, s.values[i]); lo = Math.min(lo, s.values[i]); });
    });
    const step = niceStep(hi - lo || 1);
    lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
    const y = v => m.t + ih - (v - lo) / (hi - lo) * ih;
    const band = iw / categories.length;
    const groupW = Math.min(band * 0.62, stacked ? 54 : 30 * series.length);
    const barW = stacked ? groupW : (groupW - 2 * (series.length - 1)) / series.length;
    let g = "";
    for (let t = lo; t <= hi + 1e-6; t += step) {
      g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(t)}" y2="${y(t)}" class="${Math.abs(t) < 1e-6 ? "axis-zero" : "grid"}"/>`;
      g += `<text x="${m.l - 8}" y="${y(t) + 4}" class="tick" text-anchor="end">${short(t)}</text>`;
    }
    categories.forEach((c, i) => {
      const x0 = m.l + band * i + (band - groupW) / 2;
      let pos = 0, neg = 0;
      const tipLines = series.map(s => `${s.name}: ${inr(s.values[i])}`).join("\n");
      series.forEach((s, k) => {
        const v = s.values[i]; if (!v) return;
        let a, b, x;
        if (stacked) { x = x0; if (v >= 0) { a = pos; b = pos + v; pos = b; } else { a = neg; b = neg + v; neg = b; } }
        else { x = x0 + k * (barW + 2); a = 0; b = v; }
        const top = y(Math.max(a, b)), h = Math.max(1, Math.abs(y(a) - y(b)) - (stacked ? 2 : 0));
        const fill = s.colorFn ? s.colorFn(v) : s.color;
        g += `<rect x="${x}" y="${top + (stacked && v >= 0 ? 2 : 0)}" width="${barW}" height="${h}" rx="3" fill="${fill}"/>`;
        if (labels && !stacked) g += `<text x="${x + barW / 2}" y="${v >= 0 ? top - 6 : top + h + 14}" class="val" text-anchor="middle">${short(v)}</text>`;
      });
      if (labels && stacked) g += `<text x="${x0 + groupW / 2}" y="${y(pos) - 6}" class="val" text-anchor="middle">${short(pos)}</text>`;
      g += `<text x="${m.l + band * i + band / 2}" y="${H - 8}" class="tick" text-anchor="middle">${esc(c)}</text>`;
      g += `<rect class="hit" x="${m.l + band * i}" y="${m.t}" width="${band}" height="${ih}" data-tip="${esc(c + "\n" + tipLines + (stacked ? "\nTotal: " + inr(pos + neg) : ""))}"/>`;
    });
    const legend = series.length > 1 ? `<ul class="legend">${series.map(s => `<li><i style="background:${s.color}"></i>${esc(s.name)}</li>`).join("")}</ul>` : "";
    return `${legend}<div class="chart-box"><svg id="${id}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${g}</svg></div>`;
  }

  function wireTooltips() {
    let tip = $("chartTip");
    if (!tip) { tip = document.createElement("div"); tip.id = "chartTip"; tip.className = "chart-tip"; tip.hidden = true; document.body.append(tip); }
    main.querySelectorAll(".hit").forEach(r => {
      r.addEventListener("pointermove", e => {
        const [head, ...rows] = r.dataset.tip.split("\n");
        tip.innerHTML = `<b>${esc(head)}</b>` + rows.map(x => `<span>${esc(x)}</span>`).join("");
        tip.hidden = false;
        const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8);
        tip.style.left = x + "px"; tip.style.top = (e.clientY + 14) + "px";
        r.classList.add("on");
      });
      r.addEventListener("pointerleave", () => { tip.hidden = true; r.classList.remove("on"); });
    });
  }

  async function renderInvestments() {
    const r = await json("/api/private/data?name=zerodha-returns");
    if (!r.ok) { main.innerHTML = intro("Investment returns", r.body.error || "Couldn't load the data."); return; }
    const d = r.body, ys = d.years, fy = ys.map(y => y.fy);
    const sum = k => ys.reduce((a, y) => a + y[k], 0);
    const T = { equity: sum("equity"), fo: sum("fo"), dividends: sum("dividends"), fees: sum("fees"), net: sum("net"), realized: sum("realized"),
      brokerage: sum("brokerage"), taxes: sum("taxes"), exchange: sum("exchange"), account: sum("account"), interest: sum("interest") };
    const gross = ys.reduce((a, y) => a + Math.max(0, y.equity) + Math.max(0, y.fo) + y.dividends, 0);
    const feeCats = [
      ["brokerage", "Brokerage", C.blue],
      ["taxes", "Taxes (STT, stamp duty, GST)", C.orange],
      ["exchange", "Exchange and SEBI fees", C.aqua],
      ["account", "Demat and account charges", C.yellow],
      ["interest", "Delayed payment interest", C.magenta]
    ];
    const feeMax = Math.max(...feeCats.map(([k]) => T[k]));
    main.innerHTML = `
      <header class="page-intro"><p class="kicker">Private · ${esc(d.account)}</p><h1>Investment returns</h1>
        <p class="lead">Realized results from ${esc(fy[0])} to ${esc(fy[fy.length - 1])}, after every fee and charge.</p></header>
      <dl class="kpi-row">
        <div class="kpi-hero"><dt>Net result after costs</dt><dd>${short(T.net)}</dd><small>${inr(T.net)}</small></div>
        <div><dt>Realized profit</dt><dd>${short(T.realized)}</dd><small>Equity ${short(T.equity)} · F&amp;O ${short(T.fo)}</small></div>
        <div><dt>Dividends</dt><dd>${short(T.dividends)}</dd><small>${inr(T.dividends)}</small></div>
        <div><dt>Fees and charges</dt><dd>${short(T.fees)}</dd><small>${pct(T.fees / gross)} of gross gains</small></div>
      </dl>

      <section class="chart-card"><h2>Net result by year</h2><p class="chart-sub">Realized profit plus dividends, minus all fees and charges</p>
        ${barChart({ id: "netChart", categories: fy, labels: true, label: "Net result by financial year",
          series: [{ name: "Net result", color: C.gain, colorFn: v => v >= 0 ? C.gain : C.loss, values: ys.map(y => y.net) }] })}
      </section>

      <section class="chart-card"><h2>Realized profit by source</h2><p class="chart-sub">Stocks and ETFs compared with futures and options, before costs</p>
        ${barChart({ id: "sourceChart", categories: fy, label: "Realized profit from equity and from futures and options by year",
          series: [{ name: "Equity (stocks, ETFs, funds)", color: C.blue, values: ys.map(y => y.equity) }, { name: "Futures and options", color: C.orange, values: ys.map(y => y.fo) }] })}
      </section>

      <section class="chart-card"><h2>Fees and charges by year</h2><p class="chart-sub">Everything Zerodha, the exchanges and the government took</p>
        ${barChart({ id: "feeChart", categories: fy, stacked: true, labels: true, label: "Fees and charges by year and type",
          series: feeCats.map(([k, name, color]) => ({ name, color, values: ys.map(y => y[k]) })) })}
        <h3 class="mini-head">All years, by type</h3>
        <ul class="fee-bars">${feeCats.map(([k, name, color]) => `
          <li><span>${esc(name)}</span><i><b style="width:${(T[k] / feeMax * 100).toFixed(1)}%;background:${color}"></b></i><strong>${inr(T[k])}</strong></li>`).join("")}
        </ul>
      </section>

      <section class="chart-card"><h2>Year by year</h2>
        <div class="table-scroll"><table class="investment-table returns-table">
          <thead><tr><th scope="col">Year</th><th scope="col">Equity</th><th scope="col">F&amp;O</th><th scope="col">Dividends</th><th scope="col">Fees and charges</th><th scope="col">Net</th></tr></thead>
          <tbody>${ys.map(y => `<tr><th scope="row">${esc(y.fy)}</th><td>${inr(y.equity)}</td><td>${inr(y.fo)}</td><td>${inr(y.dividends)}</td><td>${inr(-y.fees)}</td><td class="${y.net < 0 ? "neg" : "pos"}">${inr(y.net)}</td></tr>`).join("")}</tbody>
          <tfoot><tr><th scope="row">Total</th><td>${inr(T.equity)}</td><td>${inr(T.fo)}</td><td>${inr(T.dividends)}</td><td>${inr(-T.fees)}</td><td class="${T.net < 0 ? "neg" : "pos"}">${inr(T.net)}</td></tr></tfoot>
        </table></div>
        <p class="chart-note">${esc(d.basis)} Taxes here are transaction taxes (STT, stamp duty, GST on charges), not income tax.</p>
      </section>
      ${signOutButton()}`;
    wireTooltips(); wireSignOut();
  }

  json("/api/auth/session").then(r => {
    if (!r.ok || !r.body.signedIn) { document.cookie = "ad_signed_in=; Path=/; Max-Age=0"; return renderLogin(r.body.configured !== false, r.body.totp); }
    if (page === "me-investments") return renderInvestments();
    return renderHome(r.body.totp);
  }).catch(() => { main.innerHTML = intro("Private", "Couldn't reach the server. Please refresh."); });
})();
