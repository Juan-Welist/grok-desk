/* Swarm Core v8 — Premium Operational UI Refinement.
   100% real R2 JSON data (state, bots, activity, coins, orders, account, chart). Never fabricates missing fields. */
(function (global) {
  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  function fmtTime(ts) {
    if (!ts) return "--:--:--";
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return String(ts).slice(11, 19) || "--:--";
    try {
      return new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Rome",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(d);
    } catch (_) {
      return d.toTimeString().slice(0, 8);
    }
  }

  function fmtAge(ts) {
    return (global.DeskTruth && DeskTruth.fmtAge) ? DeskTruth.fmtAge(ts) : "—";
  }

  function fmtAgeMin(m) {
    const v = Number(m);
    if (!Number.isFinite(v)) return null;
    if (v < 60) return Math.round(v) + "m";
    return (v / 60).toFixed(1) + "h";
  }

  function fmtCompactUsd(n) {
    const v = Number(n);
    if (!Number.isFinite(v)) return null;
    const sign = v < 0 ? "-" : "";
    const a = Math.abs(v);
    if (a >= 1e9) return sign + "$" + (a / 1e9).toFixed(2) + "B";
    if (a >= 1e6) return sign + "$" + (a / 1e6).toFixed(2) + "M";
    if (a >= 1e3) return sign + "$" + (a / 1e3).toFixed(1) + "K";
    return sign + "$" + a.toFixed(a < 10 ? 2 : 0);
  }

  function fmtPct(n) {
    const v = Number(n);
    if (!Number.isFinite(v)) return null;
    return (v > 0 ? "+" : "") + v.toFixed(1) + "%";
  }

  function num(n) {
    if (n == null || n === "") return null;
    const v = Number(n);
    return Number.isFinite(v) ? v : null;
  }

  function truthy(v) {
    return v === true || v === 1 || v === "1" || v === "true";
  }

  function formatPosPrice(n) {
    const v = num(n);
    if (v == null) return "—";
    const abs = Math.abs(v);
    if (abs >= 1) return global.Screens.formatUsd(v, abs >= 100 ? 2 : 4);
    if (abs >= 0.01) {
      return "$" + v.toLocaleString("en-US", { minimumFractionDigits: 4, maximumFractionDigits: 6 });
    }
    const raw = v.toFixed(10).replace(/0+$/, "").replace(/\.$/, "");
    return "$" + raw;
  }

  function priceStrong(n) {
    const label = formatPosPrice(n);
    const longCls = label.length >= 12 ? " is-long-px" : "";
    return `<strong class="${longCls.trim()}">${esc(label)}</strong>`;
  }

  function formatMultX(n) {
    const v = num(n);
    if (v == null) return null;
    return v.toFixed(2) + "x";
  }

  function formatSignedUsd(n) {
    const v = num(n);
    if (v == null) return null;
    return (v > 0 ? "+" : "") + global.Screens.formatUsd(v);
  }

  function formatHoldDuration(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) return h + "h" + String(m).padStart(2, "0") + "m";
    if (m > 0) return m + "m";
    return s + "s";
  }

  function holdLabel(openedAt, timeoutH) {
    const opened = Date.parse(openedAt);
    if (!Number.isFinite(opened)) return "—";
    const heldMs = Math.max(0, Date.now() - opened);
    const timeoutN = num(timeoutH);
    if (timeoutN == null) return formatHoldDuration(heldMs);
    const timeoutMs = timeoutN * 3600 * 1000;
    const leftMs = timeoutMs - heldMs;
    const held = formatHoldDuration(heldMs);
    if (leftMs <= 0) return held + " · timeout";
    return held + " · " + formatHoldDuration(leftMs) + " left";
  }

  function clampPct(n) {
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(100, n));
  }

  function findCoin(evt, mint) {
    if (!mint) return null;
    return getCoins(evt).find((c) => c && c.mint === mint) || null;
  }

  function resolveLivePrice(evt, p, coin) {
    const direct = num(p && (p.current_price ?? p.price));
    if (direct != null) return direct;
    const st = (evt && evt.state) || {};
    if (p && p.mint && st.prices && typeof st.prices === "object") {
      const mapped = num(st.prices[p.mint] ?? (st.prices[p.mint] && st.prices[p.mint].price));
      if (mapped != null) return mapped;
    }
    if (coin) {
      const fromCoin = num(coin.price ?? coin.current_price);
      if (fromCoin != null) return fromCoin;
    }
    return null;
  }

  function coinUrlFor(p, coin) {
    const direct = global.Screens && global.Screens.safeUrl
      ? global.Screens.safeUrl((p && p.coin_url) || (coin && (coin.url || coin.coin_url)))
      : null;
    if (direct) return direct;
    if (p && p.mint) return "https://fomo.family/tokens/solana/" + encodeURIComponent(p.mint);
    return null;
  }

  function enrichPosition(evt, p) {
    const coin = findCoin(evt, p && p.mint);
    const entry = num(p.entry_price);
    const current = resolveLivePrice(evt, p, coin);
    const peak = num(p.peak_price);
    const tokens = num(p.tokens);
    const size = num(p.size_usd);
    const multiple = num(p.multiple) ?? (entry && current != null ? current / entry : null);
    const peakMultiple = num(p.peak_multiple) ?? (entry && peak != null ? peak / entry : null);
    const value = num(p.current_value_usd)
      ?? (tokens != null && current != null ? tokens * current : null)
      ?? num(p.value_usd)
      ?? size;
    let pnlUsd = num(p.unrealized_pnl_usd) ?? num(p.pnl_usd);
    if (pnlUsd == null && value != null && size != null) pnlUsd = value - size;
    let pnlPct = num(p.unrealized_pnl_pct) ?? num(p.pnl_pct);
    if (pnlPct == null && multiple != null) pnlPct = (multiple - 1) * 100;
    const tp1 = num(p.tp1_price) ?? num(p.tp_price);
    const tp2 = num(p.tp2_price);
    const trailOn = truthy(p.trail_active);
    const trailStop = num(p.trail_stop_price);
    const stop = (trailOn && trailStop != null) ? trailStop : num(p.stop_price);
    return {
      raw: p,
      coin,
      mint: p.mint || "",
      symbol: p.symbol || "POS",
      status: String(p.status || "OPEN").toUpperCase(),
      entry,
      current,
      peak,
      tokens,
      size,
      value,
      multiple,
      peakMultiple,
      pnlUsd,
      pnlPct,
      tp1,
      tp2,
      stop,
      stopRaw: num(p.stop_price),
      trailOn,
      trailStop,
      tpDone: truthy(p.tp_done),
      tp2Done: truthy(p.tp2_done),
      timeoutH: num(p.timeout_h),
      openedAt: p.opened_at || null,
      marketCap: num(p.market_cap) ?? num(coin && coin.market_cap),
      liquidity: num(p.liquidity_usd) ?? num(coin && (coin.liquidity_usd ?? coin.liquidity)),
      score: num(p.score) ?? num(coin && coin.score),
      coinUrl: coinUrlFor(p, coin),
    };
  }

  function rangePct(price, lo, hi) {
    if (price == null || lo == null || hi == null || hi === lo) return null;
    return clampPct(((price - lo) / (hi - lo)) * 100);
  }

  function renderPositionCard(evt, p) {
    const pos = enrichPosition(evt, p);
    const pnlUp = pos.pnlUsd != null ? pos.pnlUsd >= 0 : (pos.pnlPct != null ? pos.pnlPct >= 0 : true);
    const pnlBits = [];
    if (pos.pnlUsd != null) pnlBits.push(formatSignedUsd(pos.pnlUsd));
    const pctMult = [];
    if (pos.pnlPct != null) pctMult.push(fmtPct(pos.pnlPct));
    if (pos.multiple != null) pctMult.push(formatMultX(pos.multiple));
    if (pctMult.length) pnlBits.push("(" + pctMult.join(" · ") + ")");
    const pnlStr = pnlBits.length ? pnlBits.join(" ") : "—";

    const pills = [`<span class="pc-pill is-open">${esc(pos.status || "OPEN")}</span>`];
    if (pos.tpDone) pills.push('<span class="pc-pill is-tp">TP1 ✓</span>');
    if (pos.tp2Done) pills.push('<span class="pc-pill is-tp">TP2 ✓</span>');
    if (pos.trailOn) pills.push('<span class="pc-pill is-trail">TRAIL ON</span>');

    const nowBits = [formatPosPrice(pos.current)];
    if (pos.multiple != null && pos.current != null) nowBits.push(formatMultX(pos.multiple));
    const peakBits = [formatPosPrice(pos.peak)];
    if (pos.peakMultiple != null && pos.peak != null) peakBits.push(formatMultX(pos.peakMultiple));

    const lo = pos.stop != null ? pos.stop : pos.entry;
    const hi = pos.tp2 != null ? pos.tp2 : (pos.tp1 != null ? pos.tp1 : pos.peak);
    const markNow = rangePct(pos.current, lo, hi);
    const markEntry = rangePct(pos.entry, lo, hi);
    const markTp1 = rangePct(pos.tp1, lo, hi);
    const markPeak = rangePct(pos.peak, lo, hi);
    const fillW = markNow != null ? markNow : 0;
    const barTone = pnlUp ? "is-up" : "is-down";

    const levels = [];
    levels.push(`<span class="pc-lv is-sl">SL ${esc(formatPosPrice(pos.stopRaw != null ? pos.stopRaw : pos.stop))}</span>`);
    levels.push(`<span class="pc-lv is-tp">TP1 ${esc(formatPosPrice(pos.tp1))}</span>`);
    levels.push(`<span class="pc-lv is-tp">TP2 ${esc(formatPosPrice(pos.tp2))}</span>`);
    if (pos.trailOn) {
      levels.push(`<span class="pc-lv is-trail">TRAIL ${esc(formatPosPrice(pos.trailStop != null ? pos.trailStop : pos.stop))}</span>`);
    }

    const meta = [];
    meta.push(`<span class="pc-hold" data-opened-at="${esc(pos.openedAt || "")}" data-timeout-h="${esc(String(pos.timeoutH))}">${esc(holdLabel(pos.openedAt, pos.timeoutH))}</span>`);
    if (pos.marketCap != null) meta.push(`<span><b>MC</b> ${esc(fmtCompactUsd(pos.marketCap) || "—")}</span>`);
    if (pos.liquidity != null) meta.push(`<span><b>LIQ</b> ${esc(fmtCompactUsd(pos.liquidity) || "—")}</span>`);
    if (pos.score != null) meta.push(`<span><b>SCORE</b> ${esc(String(Math.round(pos.score)))}</span>`);

    const fomo = pos.coinUrl
      ? `<a class="pc-fomo" href="${esc(pos.coinUrl)}" target="_blank" rel="noopener noreferrer">FOMO ↗</a>`
      : "";

    return `
      <article class="pos-card" data-dest="coin" data-mint="${esc(pos.mint)}" tabindex="0" role="link" aria-label="Open ${esc(pos.symbol)} details">
        <div class="pc-head">
          <div class="pc-id">
            <button type="button" class="pc-sym" data-dest="coin" data-mint="${esc(pos.mint)}">$${esc(pos.symbol)}</button>
            <div class="pc-pills">${pills.join("")}</div>
          </div>
          <span class="pc-pnl ${pnlUp ? "is-up" : "is-down"}">${esc(pnlStr)}</span>
        </div>
        <div class="pc-grid">
          <div><span>ENTRY</span>${priceStrong(pos.entry)}<em>${esc(pos.size != null ? global.Screens.formatUsd(pos.size) : "—")}</em></div>
          <div><span>NOW</span>${priceStrong(pos.current)}${nowBits[1] ? `<em>${esc(nowBits[1])}</em>` : ""}</div>
          <div><span>VALUE</span><strong>${esc(pos.value != null ? global.Screens.formatUsd(pos.value) : "—")}</strong></div>
          <div><span>PEAK</span>${priceStrong(pos.peak)}${peakBits[1] ? `<em>${esc(peakBits[1])}</em>` : ""}</div>
        </div>
        <div class="pc-range ${barTone}" aria-hidden="true">
          <div class="pc-track">
            <i class="pc-fill" style="width:${fillW.toFixed(1)}%"></i>
            ${markEntry != null ? `<b class="pc-tick is-entry" style="left:${markEntry.toFixed(1)}%" title="ENTRY"></b>` : ""}
            ${markTp1 != null ? `<b class="pc-tick is-tp1" style="left:${markTp1.toFixed(1)}%" title="TP1"></b>` : ""}
            ${markPeak != null ? `<b class="pc-tick is-peak" style="left:${markPeak.toFixed(1)}%" title="PEAK"></b>` : ""}
            ${markNow != null ? `<b class="pc-marker" style="left:${markNow.toFixed(1)}%"></b>` : ""}
          </div>
          <div class="pc-range-labs">
            <span>SL</span>
            <span>ENTRY</span>
            <span>TP1</span>
            <span>TP2</span>
          </div>
        </div>
        <div class="pc-levels">${levels.join("")}</div>
        <div class="pc-foot">
          <div class="pc-meta">${meta.join("")}</div>
          ${fomo}
        </div>
      </article>
    `;
  }

  function tickPositionHolds() {
    document.querySelectorAll(".pc-hold[data-opened-at]").forEach((el) => {
      el.textContent = holdLabel(el.getAttribute("data-opened-at"), el.getAttribute("data-timeout-h"));
    });
  }

  function getCoins(evt) {
    const raw = evt && evt.coins;
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw.coins)) return raw.coins;
    return [];
  }

  function getActivityRows(evt) {
    const act = evt && evt.activity;
    if (!act) return [];
    if (Array.isArray(act.rows) && act.rows.length) return act.rows;
    if (Array.isArray(act.tonight) && act.tonight.length) return act.tonight;
    if (Array.isArray(act.preview) && act.preview.length) return act.preview;
    return [];
  }

  function getOrders(evt) {
    const ord = evt && evt.orders;
    if (!ord) return [];
    if (Array.isArray(ord)) return ord;
    if (Array.isArray(ord.orders)) return ord.orders;
    if (Array.isArray(ord.rows)) return ord.rows;
    return [];
  }

  // Distinct 8-state classification for Live Trading Feed & Activity
  function classifyEvent(row) {
    const k = String((row && (row.kind || row.event || row.verdict || row.status)) || "").toLowerCase();
    const t = String((row && row.title) || "").toLowerCase();
    if (k.includes("err") || k.includes("fail") || t.includes("error")) return { label: "ERROR", cls: "st-error" };
    if (k.includes("stop") || t.includes("stop loss") || t.includes("stopped")) return { label: "STOP", cls: "st-stop" };
    if (k.includes("buy") || k === "bought" || t.includes("bought") || t.includes("enter")) return { label: "BUY", cls: "st-buy" };
    if (k.includes("sell") || k === "sold" || t.includes("sold") || t.includes("exit")) return { label: "SELL", cls: "st-sell" };
    if (k.includes("reject") || k === "kill" || k === "drop" || t.includes("skip") || t.includes("reject")) return { label: "REJECTED", cls: "st-rejected" };
    if (k === "pass" || k === "passed" || k === "approved" || k === "open") return { label: "APPROVED", cls: "st-approved" };
    if (k.includes("audit") || k.includes("analy") || k.includes("score")) return { label: "ANALYSIS", cls: "st-analysis" };
    return { label: "SCAN", cls: "st-scan" };
  }

  function inferAgent(row) {
    if (row && row.bot) return String(row.bot).toUpperCase();
    const st = classifyEvent(row).label;
    if (st === "BUY" || st === "SELL") return "EXECUTOR";
    if (st === "STOP") return "RISK";
    if (st === "ANALYSIS" || st === "APPROVED" || st === "REJECTED") return "ANALYST";
    return "SCANNER";
  }

  function fomoBadge(c, badge) {
    if (!c || !c.mint) return `<span class="st-badge ${badge.cls}">${esc(badge.label)}</span>`;
    return `<a class="st-badge st-link ${badge.cls}" href="https://fomo.family/tokens/solana/${encodeURIComponent(c.mint)}" target="_blank" rel="noopener noreferrer" title="Open on FOMO" onclick="event.stopPropagation()">${esc(badge.label)} ↗</a>`;
  }

  function coinRiskBadge(c) {
    const st = String(c.status || c.verdict || "").toLowerCase();
    if (c.has_position || st === "open") return { label: "OPEN", cls: "st-buy" };
    if (st === "pass" || st === "approved") return { label: "APPROVED", cls: "st-approved" };
    if (st === "kill" || st === "drop" || st === "rejected") return { label: "REJECTED", cls: "st-rejected" };
    if (st === "watching" || st === "wait") return { label: "WATCH", cls: "st-scan" };
    return { label: "NEW", cls: "st-analysis" };
  }

  const CONDUIT_FEED_S = 20;

  function reducedMotion() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  // Core glow, pulse, and ambient depth track desk freshness. A ring fires only on a real state update.
  class NeuralField {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas ? canvas.getContext("2d") : null;
      this.pulses = [];
      this.motes = [];
      this.w = 0;
      this.h = 0;
      this.t = 0;
      this.level = "offline";
      this.raf = 0;
      if (this.canvas && this.ctx) {
        for (let i = 0; i < 42; i++) {
          this.motes.push({
            x: Math.random(),
            y: Math.random(),
            r: 0.6 + Math.random() * 1.3,
            a: 0.05 + Math.random() * 0.10,
            cyan: i % 3 === 0,
            drift: 0.00008 + Math.random() * 0.00016,
            phase: Math.random() * Math.PI * 2,
          });
        }
        this.resize();
        window.addEventListener("resize", () => this.resize());
        this.syncLoop();
      }
    }

    resize() {
      if (!this.canvas || !this.ctx) return;
      const rect = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = Math.max(260, rect.width || 580);
      this.h = Math.max(260, rect.height || 560);
      this.canvas.width = Math.round(this.w * dpr);
      this.canvas.height = Math.round(this.h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.draw();
    }

    setLevel(level) {
      const next = level || "offline";
      if (next !== "fresh") this.pulses = [];
      this.level = next;
      this.syncLoop();
    }

    pulse() {
      if (this.level !== "fresh" || reducedMotion()) return;
      this.pulses.push({ r: 78, alpha: 0.42 });
      if (this.pulses.length > 3) this.pulses.shift();
      this.syncLoop();
    }

    wantsMotion() {
      return this.level === "fresh" && !reducedMotion();
    }

    syncLoop() {
      if (!this.ctx) return;
      if (!this.wantsMotion()) {
        if (this.raf) {
          cancelAnimationFrame(this.raf);
          this.raf = 0;
        }
        this.draw();
        return;
      }
      if (this.raf) return;
      const step = () => {
        this.raf = 0;
        this.draw();
        if (this.wantsMotion()) this.raf = requestAnimationFrame(step);
      };
      this.raf = requestAnimationFrame(step);
    }

    draw() {
      const ctx = this.ctx;
      const w = this.w, h = this.h;
      if (!w || !h) return;
      const cx = w * 0.5, cy = h * 0.5;
      const scale = Math.min(w, h) / 520;
      const live = this.level === "fresh";
      const aging = this.level === "aging";
      ctx.clearRect(0, 0, w, h);
      if (live && !reducedMotion()) this.t += 0.016;

      const depth = ctx.createRadialGradient(cx, cy, 40 * scale, cx, cy, Math.max(w, h) * 0.62);
      if (live) {
        depth.addColorStop(0, "rgba(0, 255, 157, 0.10)");
        depth.addColorStop(0.38, "rgba(34, 211, 238, 0.05)");
        depth.addColorStop(1, "rgba(0, 0, 0, 0)");
      } else if (aging) {
        depth.addColorStop(0, "rgba(245, 158, 11, 0.08)");
        depth.addColorStop(0.42, "rgba(245, 158, 11, 0.03)");
        depth.addColorStop(1, "rgba(0, 0, 0, 0)");
      } else {
        depth.addColorStop(0, "rgba(148, 163, 184, 0.05)");
        depth.addColorStop(1, "rgba(0, 0, 0, 0)");
      }
      ctx.fillStyle = depth;
      ctx.fillRect(0, 0, w, h);

      const moteAlpha = live ? 1 : aging ? 0.55 : 0.28;
      for (const m of this.motes) {
        if (live && !reducedMotion()) {
          m.y -= m.drift;
          if (m.y < -0.02) m.y = 1.02;
        }
        const px = m.x * w + Math.sin(this.t * 0.35 + m.phase) * (live ? 4 : 0);
        const py = m.y * h;
        ctx.beginPath();
        ctx.arc(px, py, m.r, 0, Math.PI * 2);
        ctx.fillStyle = m.cyan
          ? ("rgba(34, 211, 238, " + (m.a * moteAlpha).toFixed(3) + ")")
          : ("rgba(0, 255, 157, " + (m.a * moteAlpha).toFixed(3) + ")");
        ctx.fill();
      }

      const breath = live && !reducedMotion() ? (0.92 + Math.sin(this.t * 1.35) * 0.08) : 1;
      const glow = live ? 0.34 * breath : aging ? 0.16 : 0.07;
      const rAura = (live ? 236 : aging ? 210 : 188) * scale;
      const g = ctx.createRadialGradient(cx, cy, 28 * scale, cx, cy, rAura);
      if (this.level === "stale" || this.level === "offline") {
        g.addColorStop(0, "rgba(148, 163, 184, " + glow.toFixed(3) + ")");
        g.addColorStop(0.55, "rgba(100, 116, 139, 0.03)");
      } else if (aging) {
        g.addColorStop(0, "rgba(245, 158, 11, " + glow.toFixed(3) + ")");
        g.addColorStop(0.5, "rgba(245, 158, 11, 0.05)");
      } else {
        g.addColorStop(0, "rgba(0, 255, 157, " + glow.toFixed(3) + ")");
        g.addColorStop(0.42, "rgba(34, 211, 238, 0.14)");
        g.addColorStop(0.72, "rgba(0, 255, 157, 0.04)");
      }
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, rAura, 0, Math.PI * 2);
      ctx.fill();

      if (live) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, 118 * scale, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(0, 255, 157, " + (0.10 * breath).toFixed(3) + ")";
        ctx.lineWidth = 10;
        ctx.stroke();
        ctx.restore();
      }

      for (let i = this.pulses.length - 1; i >= 0; i--) {
        const pl = this.pulses[i];
        pl.r += 1.7;
        pl.alpha *= 0.978;
        if (pl.alpha < 0.02 || pl.r > 280) {
          this.pulses.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, pl.r * scale, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(0, 255, 157, " + pl.alpha.toFixed(3) + ")";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  const AGENT_META = [
    { id: "scanner", name: "SCANNER", role: "New pairs", color: "#22d3ee", slot: "orb-0" },
    { id: "analyst", name: "ANALYST", role: "Audit and rank", color: "#a855f7", slot: "orb-1" },
    { id: "brain", name: "BRAIN", role: "Size and setup", color: "#c084fc", slot: "orb-2" },
    { id: "executor", name: "EXECUTOR", role: "Order execution", color: "#00ff9d", slot: "orb-3" },
    { id: "risk", name: "RISK", role: "Stops and trail", color: "#ff4d6d", slot: "orb-4" },
  ];

  function lastActionText(feed) {
    if (!feed) return "—";
    const bits = [feed.label || feed.detail || feed.symbol || feed.reason].filter(Boolean);
    const age = fmtAge(feed.ts);
    if (age !== "—") bits.push(age);
    return bits.length ? bits.join(" · ") : "—";
  }

  function buildFiveAgents(evt) {
    const st = (evt && evt.state) || {};
    const botsPayload = evt && evt.bots;
    const rows = getActivityRows(evt);
    const T = global.DeskTruth;

    return AGENT_META.map((meta) => {
      const stateBot = T.findStateBot(st, meta.id) || {};
      const botsBot = T.findBotsBot(botsPayload, meta.id) || {};
      const heartbeat = stateBot.heartbeat || botsBot.heartbeat || null;
      const alive = stateBot.alive != null ? stateBot.alive : botsBot.alive;
      const busy = T.agentBusy(st, meta.id, botsBot);
      const stt = T.agentStatus({ heartbeat, alive, busy });
      const queue = T.queueDepth(st, meta.id);
      const feed = T.feedHead(botsBot);
      const headline = botsBot.headline || null;
      const count = T.num(botsBot.count);
      const feedAge = feed ? T.ageSec(feed.ts) : null;
      const conduitLive = !!(stt.fresh && (
        (queue != null && queue > 0)
        || T.laneMatches(st, meta.id)
        || (feedAge != null && feedAge < CONDUIT_FEED_S)
      ));
      const decisions = (Array.isArray(botsBot.decisions) && botsBot.decisions.length)
        ? botsBot.decisions
        : (Array.isArray(botsBot.feed) && botsBot.feed.length)
          ? botsBot.feed
          : rows.filter((r) => String(r.bot || "").toLowerCase() === meta.id);
      return {
        ...meta,
        status: stt.status,
        heartbeat,
        heartbeatAge: fmtAge(heartbeat),
        queue,
        queueLabel: queue == null ? "—" : String(queue),
        headline: headline || "—",
        count,
        lastAction: lastActionText(feed),
        feed,
        activePulse: stt.fresh && stt.busy,
        conduitLive,
        decisions,
        metric: headline || (count != null ? String(count) : "—"),
        task: lastActionText(feed),
      };
    });
  }

  let lastAgents = [];
  let selectedAgentId = null;

  // ---------- High-Clarity SVG Neural Conduits + Smooth Dual Photon Particles ----------
  function drawSpiderConduits(agents) {
    const svg = document.getElementById("spiderSvg");
    const arena = document.getElementById("neuralArena");
    const sun = document.getElementById("grokSun");
    if (!svg || !arena || !sun) return;

    if (window.innerWidth < 1100) {
      svg.innerHTML = "";
      return;
    }

    const base = arena.getBoundingClientRect();
    const sRect = sun.getBoundingClientRect();
    if (!base.width || !base.height || !sRect.width) return;

    svg.setAttribute("viewBox", "0 0 " + Math.round(base.width) + " " + Math.round(base.height));
    const cx = sRect.left - base.left + sRect.width * 0.5;
    const cy = sRect.top - base.top + sRect.height * 0.5;

    const defs = `<defs>
      <filter id="nodeGlow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="3.4" result="b"/>
        <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
      <filter id="beamGlow" x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="2.4" result="b"/>
        <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>`;

    const coreR = Math.max(36, sRect.width * 0.46);
    const paths = agents.map((ag, idx) => {
      const nodeEl = document.getElementById("agent-node-" + ag.id);
      if (!nodeEl) return "";
      const nr = nodeEl.getBoundingClientRect();
      const nx = nr.left - base.left + nr.width * 0.5;
      const ny = nr.top - base.top + nr.height * 0.5;

      const dx = nx - cx;
      const dy = ny - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist;
      const uy = dy / dist;
      const sx = cx + ux * coreR;
      const sy = cy + uy * coreR;
      const nodePad = Math.min(nr.width, nr.height) * 0.42;
      const ex = nx - ux * nodePad;
      const ey = ny - uy * nodePad;
      const mx = (sx + ex) * 0.5 - (ey - sy) * 0.20;
      const my = (sy + ey) * 0.5 + (ex - sx) * 0.20;
      const pid = "conduit-" + ag.id;
      const d = `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;

      const isActive = !!ag.conduitLive;
      const strokeOp = isActive ? "0.88" : "0.34";
      const sw = isActive ? "2.4" : "1.45";
      const dur = (2.4 + (idx % 4) * 0.4).toFixed(2);

      const particles = isActive
        ? `<circle r="3.2" fill="#ffffff" filter="url(#nodeGlow)">
             <animateMotion dur="${dur}s" repeatCount="indefinite"><mpath href="#${pid}"/></animateMotion>
           </circle>
           <circle r="2.2" fill="${ag.color}" opacity="0.95" filter="url(#nodeGlow)">
             <animateMotion dur="${dur}s" begin="${(Number(dur) * 0.48).toFixed(2)}s" repeatCount="indefinite"><mpath href="#${pid}"/></animateMotion>
           </circle>`
        : "";

      return `
        <path d="${d}" fill="none" stroke="rgba(4,7,13,0.55)" stroke-width="${isActive ? 6 : 3.4}" stroke-linecap="round" />
        <path d="${d}" fill="none" stroke="${ag.color}" stroke-width="${isActive ? 5.2 : 3.1}" opacity="${isActive ? 0.22 : 0.10}" stroke-linecap="round" filter="url(#beamGlow)" />
        <path id="${pid}" d="${d}" fill="none" stroke="${ag.color}" stroke-width="${sw}" opacity="${strokeOp}" stroke-linecap="round" ${isActive ? 'filter="url(#nodeGlow)"' : ""} />
        ${particles}
      `;
    }).join("");

    svg.innerHTML = defs + paths;
  }

  function renderOrbitalNodes(agents) {
    const host = document.getElementById("orbitalNodes");
    if (!host) return;
    host.innerHTML = agents.map((ag) => {
      const stCls = ag.status === "BUSY" ? "is-busy is-pulsing"
        : ag.status === "IDLE" ? "is-idle"
        : ag.status === "STALE" ? "is-warn"
        : "is-down";
      const selCls = selectedAgentId === ag.id ? "is-selected" : "";
      return `
        <button type="button" class="agent-node ${ag.slot} ${stCls} ${selCls}" id="agent-node-${ag.id}" data-agent="${ag.id}" style="--node-accent:${ag.color}">
          <div class="an-top">
            <span class="an-dot"></span>
            <span class="an-name">${esc(ag.name)}</span>
            <span class="an-status">${esc(ag.status)}</span>
          </div>
          <div class="an-meta">
            <span data-hb="${esc(ag.heartbeat || "")}">HB ${esc(ag.heartbeatAge)}</span>
            <span>Q ${esc(ag.queueLabel)}</span>
          </div>
          <div class="an-task">${esc(ag.headline)}</div>
          <div class="an-last">${esc(ag.lastAction)}</div>
        </button>
      `;
    }).join("");
  }

  function renderDrawer(agentId) {
    const drawer = document.getElementById("agentDrawer");
    const body = document.getElementById("agentDrawerBody");
    if (!drawer || !body) return;
    if (!agentId) {
      drawer.hidden = true;
      selectedAgentId = null;
      return;
    }
    const ag = lastAgents.find((a) => a.id === agentId);
    if (!ag) return;
    selectedAgentId = agentId;
    const stLabel = ag.status || "OFFLINE";
    const rowsHtml = (ag.decisions || []).slice(0, 8).map((r) => {
      const ev = classifyEvent(r);
      return `
        <div class="dr-row">
          <span class="dr-time">${esc(fmtTime(r.ts))}</span>
          <span class="st-badge ${ev.cls}">${esc(ev.label)}</span>
          <span class="dr-title">${esc(r.title || r.label || r.symbol || "—")}</span>
          <span class="dr-val">${esc(r.value || r.detail || r.subtitle || "")}</span>
        </div>
      `;
    }).join("") || '<div class="ck-empty">No recent events recorded for this agent yet.</div>';

    body.innerHTML = `
      <div class="dr-head" style="--node-accent:${ag.color}">
        <div>
          <div class="dr-kicker">${esc(ag.role)}</div>
          <h3>${esc(ag.name)}</h3>
        </div>
        <span class="dr-status is-${String(stLabel).toLowerCase()}">${esc(stLabel)}</span>
      </div>
      <div class="dr-stats">
        <div><span>HEADLINE</span><strong>${esc(ag.headline)}</strong></div>
        <div><span>HEARTBEAT</span><strong data-hb="${esc(ag.heartbeat || "")}">${esc(ag.heartbeatAge)}</strong></div>
        <div><span>QUEUE</span><strong>${esc(ag.queueLabel)}</strong></div>
        <div><span>LAST ACTION</span><strong>${esc(ag.lastAction)}</strong></div>
      </div>
      <div class="dr-task">${esc(ag.lastAction)}</div>
      <div class="dr-subhead">RECENT AGENT TELEMETRY</div>
      <div class="dr-list">${rowsHtml}</div>
    `;
    drawer.hidden = false;
    renderOrbitalNodes(lastAgents);
    requestAnimationFrame(() => drawSpiderConduits(lastAgents));
  }

  // ---------- 3 & 4. Token Scanner + Top Opportunities (Real fields only) ----------
  function renderLeftRail(evt) {
    const scanEl = document.getElementById("railScanner");
    const rankEl = document.getElementById("railRanks");
    const coins = getCoins(evt);

    if (scanEl) {
      if (!coins.length) {
        scanEl.innerHTML = '<div class="ck-empty">No scanner coins in coins.json</div>';
      } else {
        scanEl.innerHTML = coins.slice(0, 6).map((c) => {
          const chg = c.change_5m != null ? Number(c.change_5m) : c.h1_change_pct != null ? Number(c.h1_change_pct) : null;
          const chgStr = Number.isFinite(chg) ? fmtPct(chg) : "—";
          const chgCls = Number.isFinite(chg) ? (chg >= 0 ? "is-up" : "is-down") : "is-muted";
          const badge = coinRiskBadge(c);

          const chips = [];
          const ageS = fmtAgeMin(c.age_min);
          if (ageS) chips.push(`<span><b>AGE</b> ${esc(ageS)}</span>`);
          const liqS = fmtCompactUsd(c.liquidity_usd);
          if (liqS) chips.push(`<span><b>LIQ</b> ${esc(liqS)}</span>`);
          const volS = fmtCompactUsd(c.volume_m5);
          if (volS) chips.push(`<span><b>VOL</b> ${esc(volS)}</span>`);
          // Market Cap ONLY if present in payload — never invent!
          const mcS = c.market_cap != null ? fmtCompactUsd(c.market_cap) : null;
          if (mcS) chips.push(`<span><b>MC</b> ${esc(mcS)}</span>`);

          return `
            <button type="button" class="scan-card" data-dest="${c.has_audit ? "audit" : "coin"}" data-mint="${esc(c.mint || "")}">
              <div class="sc-top">
                <span class="sc-sym">$${esc(String(c.symbol || "?").slice(0, 10))}</span>
                <span class="sc-chg ${chgCls}">${esc(chgStr)}</span>
                ${fomoBadge(c, badge)}
              </div>
              ${chips.length ? `<div class="sc-meta">${chips.join("")}</div>` : ""}
            </button>
          `;
        }).join("");
      }
    }

    if (rankEl) {
      if (!coins.length) {
        rankEl.innerHTML = '<div class="ck-empty">No ranked coins yet</div>';
      } else {
        // Rank by open > approved/pass > real score descending > watching > rejected
        const ranked = [...coins].sort((a, b) => {
          const prio = (x) => {
            if (x.has_position || x.status === "open") return 4;
            if (x.status === "pass" || x.verdict === "pass") return 3;
            if (x.status === "watching" || x.verdict === "wait") return 2;
            if (x.status === "kill" || x.verdict === "kill") return 0;
            return 1;
          };
          const dp = prio(b) - prio(a);
          if (dp !== 0) return dp;
          return (Number(b.score) || -1) - (Number(a.score) || -1);
        }).slice(0, 6);

        rankEl.innerHTML = ranked.map((c, idx) => {
          const hasScore = c.score != null && Number.isFinite(Number(c.score));
          const sc = hasScore ? Math.max(0, Math.min(100, Number(c.score))) : null;
          const badge = coinRiskBadge(c);
          const isApproved = badge.label === "APPROVED" || badge.label === "OPEN";
          const isRejected = badge.label === "REJECTED";
          const barCls = isApproved ? "bar-ok" : isRejected ? "bar-bad" : "bar-mid";
          const bar = sc != null
            ? `<div class="opp-bar ${barCls}"><i style="width:${Math.max(0, Math.min(100, sc)).toFixed(0)}%"></i></div>`
            : "";
          return `
            <button type="button" class="opp-row ${isApproved ? "is-hot" : isRejected ? "is-dim" : ""}" data-dest="${c.has_audit ? "audit" : "coin"}" data-mint="${esc(c.mint || "")}">
              <div class="opp-top">
                <span class="opp-rank">#${idx + 1}</span>
                <span class="opp-sym">$${esc(String(c.symbol || "?").slice(0, 9))}</span>
                <span class="opp-score">${sc != null ? Math.round(sc) : "—"}</span>
                ${fomoBadge(c, badge)}
              </div>
              ${bar}
            </button>
          `;
        }).join("");
      }
    }
  }

  // ---------- 5 & 6. Active Positions + 8-State Live Trading Feed ----------
  function renderRightRail(evt) {
    const posEl = document.getElementById("railPositions");
    const feedEl = document.getElementById("railFeed");
    const st = (evt && evt.state) || {};
    const positions = Array.isArray(st.open_positions) ? st.open_positions : [];
    const rows = getActivityRows(evt);

    if (posEl) {
      if (!positions.length) {
        posEl.innerHTML = '<div class="pos-flat">No open positions</div>';
      } else {
        posEl.innerHTML = positions.map((p) => renderPositionCard(evt, p)).join("");
      }
    }

    if (feedEl) {
      if (!rows.length) {
        feedEl.innerHTML = '<div class="ck-empty">No activity rows yet</div>';
      } else {
        feedEl.innerHTML = rows.slice(0, 6).map((r) => {
          const ev = classifyEvent(r);
          const ag = r.bot ? String(r.bot).toUpperCase() : "—";
          return `
            <button type="button" class="feed-card" data-dest="${r.kind === "rejected" ? "audit" : "coin"}" data-mint="${esc(r.mint || "")}">
              <div class="fc-top">
                <span class="fc-time">${esc(fmtTime(r.ts))}</span>
                <span class="fc-agent">${esc(ag)}</span>
                <span class="st-badge ${ev.cls}">${esc(ev.label)}</span>
              </div>
              <div class="fc-bot">
                <span class="fc-title">${esc(String(r.title || r.symbol || "Event"))}</span>
                <span class="fc-val">${esc(String(r.value || ""))}</span>
              </div>
            </button>
          `;
        }).join("");
      }
    }
  }

  function countWinsLosses(evt) {
    const orders = getOrders(evt);
    const closed = orders.filter((o) => o && (o.pnl_usd != null || o.pnl != null || o.realized_pnl != null));
    if (!closed.length) return null;
    let wins = 0, losses = 0;
    closed.forEach((o) => {
      const pnl = Number(o.pnl_usd ?? o.pnl ?? o.realized_pnl);
      if (!Number.isFinite(pnl) || pnl === 0) return;
      if (pnl > 0) wins++;
      else losses++;
    });
    return { wins, losses };
  }

  // ---------- 8. Bottom Deck (Recent Orders, Swarm Activity Log, Risk Guard) ----------
  function renderBottomDeck(evt) {
    const ordEl = document.getElementById("deckOrders");
    const riskEl = document.getElementById("deckRisk");
    const st = (evt && evt.state) || {};
    const acct = (evt && evt.account) || {};
    const orders = getOrders(evt);
    const rows = getActivityRows(evt);

    if (ordEl) {
      const list = orders.length ? orders.slice(0, 6) : rows.filter((r) => ["BUY", "SELL", "STOP"].includes(classifyEvent(r).label)).slice(0, 6);
      if (!list.length) {
        ordEl.innerHTML = '<div class="ck-empty">No filled orders yet tonight</div>';
      } else {
        ordEl.innerHTML = list.map((o) => {
          const ev = classifyEvent(o);
          return `
            <div class="ord-card">
              <span class="fc-time">${esc(fmtTime(o.ts).slice(0, 5))}</span>
              <span class="st-badge ${ev.cls}">${esc(ev.label)}</span>
              <span class="ord-sym">${esc(o.symbol || o.title || "Order")}</span>
              <span class="ord-val">${esc(o.value || (o.usd != null ? global.Screens.formatUsd(o.usd) : ""))}</span>
            </div>
          `;
        }).join("");
      }
    }

    if (riskEl) {
      const cashVal = acct.cash != null ? acct.cash : st.cash;
      const openN = Array.isArray(st.open_positions) ? st.open_positions.length : null;
      const hdrCash = document.getElementById("hdrCash");
      if (hdrCash) hdrCash.textContent = cashVal != null ? global.Screens.formatUsd(cashVal) : "—";

      const wl = countWinsLosses(evt);
      const hw = document.getElementById("hudWins");
      const hl = document.getElementById("hudLosses");
      if (hw) hw.textContent = wl ? (wl.wins + "W") : "—";
      if (hl) hl.textContent = wl ? (wl.losses + "L") : "—";

      const settings = evt && evt.settings;
      const T = global.DeskTruth;
      const ticket = T.settingValue(settings, ["ticket_usd", "size_usd", "ticket"]);
      const stop = T.settingValue(settings, ["stop_pct", "stop_loss_pct", "sl_pct"]);
      const trail = T.settingValue(settings, ["trail_pct", "trail"]);
      const night = T.settingValue(settings, ["night_stop_pct", "night_pct", "night_stop"]);
      const tp = T.settingValue(settings, ["tp_x", "tp1_x"]);
      riskEl.innerHTML = `
        <div class="rg-grid">
          <div class="rg-pill"><span>TICKET</span><strong>${esc(ticket != null ? global.Screens.formatUsd(ticket) : "—")}</strong></div>
          <div class="rg-pill is-risk"><span>STOP LOSS</span><strong>${esc(stop != null ? ("-" + String(stop).replace(/^-/, "") + "%") : "—")}</strong></div>
          <div class="rg-pill is-ok"><span>TRAIL</span><strong>${esc(trail != null || tp != null ? [trail != null ? (trail + "%") : null, tp != null ? ("TP " + tp + "x") : null].filter(Boolean).join(" · ") : "—")}</strong></div>
          <div class="rg-pill is-risk"><span>NIGHT STOP</span><strong>${esc(night != null ? ("-" + String(night).replace(/^-/, "") + "%") : "—")}</strong></div>
          <div class="rg-pill"><span>CASH</span><strong>${esc(cashVal != null ? global.Screens.formatUsd(cashVal) : "—")}</strong></div>
          <div class="rg-pill"><span>OPEN</span><strong>${esc(openN != null ? String(openN) : "—")}</strong></div>
        </div>
      `;
    }
  }

  // ---------- Equity Summary Header (Start, Current, Net P&L, Return %) ----------
  function renderChartSummary(evt, activeRange) {
    const el = document.getElementById("chartSummary");
    if (!el) return;
    const ch = evt && evt.chart;
    const st = (evt && evt.state) || {};
    const payload = ch && (ch[activeRange] || ch.LIVE);
    const pts = (payload && payload.points) || [];

    const firstV = payload && Number.isFinite(Number(payload.start))
      ? Number(payload.start)
      : (pts[0] ? Number(Array.isArray(pts[0]) ? pts[0][1] : (pts[0].v ?? pts[0].value)) : null);
    const lastV = Number.isFinite(Number(st.balance))
      ? Number(st.balance)
      : (pts.length ? Number(Array.isArray(pts[pts.length - 1]) ? pts[pts.length - 1][1] : (pts[pts.length - 1].v ?? pts[pts.length - 1].value)) : null);

    const net = (Number.isFinite(firstV) && Number.isFinite(lastV)) ? (lastV - firstV) : null;
    const ret = (Number.isFinite(net) && firstV > 0) ? ((net / firstV) * 100) : null;
    const cls = net != null ? (net >= 0 ? "is-up" : "is-down") : "";

    el.innerHTML = `
      <div class="cs-cell"><span>START</span><strong>${firstV != null ? global.Screens.formatUsd(firstV) : "—"}</strong></div>
      <div class="cs-cell"><span>CURRENT</span><strong>${lastV != null ? global.Screens.formatUsd(lastV) : "—"}</strong></div>
      <div class="cs-cell"><span>NET P&amp;L</span><strong class="${cls}">${net != null ? ((net >= 0 ? "+" : "") + global.Screens.formatUsd(net)) : "—"}</strong></div>
      <div class="cs-cell"><span>RETURN</span><strong class="${cls}">${ret != null ? ((ret >= 0 ? "+" : "") + ret.toFixed(2) + "%") : "—"}</strong></div>
    `;
  }

  let fieldInst = null;
  let lastSig = "";

  function applyArenaFreshness(freshness) {
    const level = (freshness && freshness.level) || "offline";
    document.body.dataset.fresh = level;
    const arena = document.getElementById("neuralArena");
    if (arena) {
      arena.classList.remove("is-fresh", "is-aging", "is-stale", "is-offline");
      arena.classList.add("is-" + level);
    }
    const tag = document.getElementById("coreStaleTag");
    if (tag) tag.hidden = !(level === "stale" || level === "offline");
    if (tag && level === "offline") tag.textContent = "OFFLINE";
    else if (tag) tag.textContent = "STALE";
  }

  function render(evt, activeRange) {
    if (!fieldInst) {
      const c = document.getElementById("neuralCanvas");
      if (c) fieldInst = new NeuralField(c);
    }

    const st = (evt && evt.state) || {};
    const T = global.DeskTruth;
    const freshness = T.deskFreshness(st, evt && evt.fetchedAt);
    T.applyFreshness(document, freshness);
    applyArenaFreshness(freshness);
    if (fieldInst) fieldInst.setLevel(freshness.level);

    const running = (evt.bots && evt.bots.running != null) ? evt.bots.running
      : (st.bots_running != null ? st.bots_running : null);
    const watching = st.watching_count != null ? st.watching_count : null;
    const scans = st.scans_tonight != null ? st.scans_tonight : null;
    const mode = st.mode ? String(st.mode).toUpperCase() : null;
    const coreReadout = document.getElementById("coreReadout");
    if (coreReadout) {
      const bits = [];
      if (running != null) bits.push(running + " running");
      if (watching != null) bits.push(watching + " watching");
      if (scans != null) bits.push(scans + " scans");
      if (mode) bits.push(mode);
      coreReadout.textContent = bits.length ? bits.join(" · ") : "—";
    }

    lastAgents = buildFiveAgents(evt);
    renderOrbitalNodes(lastAgents);
    renderLeftRail(evt);
    renderRightRail(evt);
    renderBottomDeck(evt);
    renderChartSummary(evt, activeRange || "LIVE");

    if (selectedAgentId) renderDrawer(selectedAgentId);

    const sig = String(st.updated_at || st.ts || "");
    if (sig && sig !== lastSig) {
      const first = !lastSig;
      lastSig = sig;
      if (!first && fieldInst && freshness.level === "fresh") fieldInst.pulse();
    }

    requestAnimationFrame(() => drawSpiderConduits(lastAgents));
  }

  function tickLive(evt) {
    if (!evt || !evt.state || !global.DeskTruth) return;
    const T = global.DeskTruth;
    const freshness = T.deskFreshness(evt.state, evt.fetchedAt);
    T.applyFreshness(document, freshness);
    applyArenaFreshness(freshness);
    if (fieldInst) fieldInst.setLevel(freshness.level);
    document.querySelectorAll(".an-meta [data-hb]").forEach((el) => {
      const ts = el.getAttribute("data-hb");
      el.textContent = "HB " + (ts ? fmtAge(ts) : "—");
    });
    document.querySelectorAll(".dr-stats [data-hb]").forEach((el) => {
      const ts = el.getAttribute("data-hb");
      el.textContent = ts ? fmtAge(ts) : "—";
    });
    lastAgents = buildFiveAgents(evt);
    lastAgents.forEach((ag) => {
      const node = document.getElementById("agent-node-" + ag.id);
      if (!node) return;
      const statusEl = node.querySelector(".an-status");
      if (statusEl) statusEl.textContent = ag.status;
      node.classList.toggle("is-busy", ag.status === "BUSY");
      node.classList.toggle("is-pulsing", !!ag.activePulse);
      node.classList.toggle("is-idle", ag.status === "IDLE");
      node.classList.toggle("is-warn", ag.status === "STALE");
      node.classList.toggle("is-down", ag.status === "OFFLINE");
    });
    drawSpiderConduits(lastAgents);
  }

  document.addEventListener("click", (e) => {
    const node = e.target.closest(".agent-node[data-agent]");
    if (node) {
      renderDrawer(node.getAttribute("data-agent"));
      return;
    }
    if (e.target.closest("#agentDrawerClose") || e.target.id === "agentDrawer") {
      renderDrawer(null);
      return;
    }
    if (e.target.closest("a")) return;
    const coinBtn = e.target.closest("#view-home [data-mint]");
    if (coinBtn) {
      const mint = coinBtn.getAttribute("data-mint");
      const dest = coinBtn.getAttribute("data-dest") || "coin";
      if (mint) location.hash = "#" + dest + "/" + encodeURIComponent(mint);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && selectedAgentId) renderDrawer(null);
    if ((e.key === "Enter" || e.key === " ") && e.target && e.target.classList && e.target.classList.contains("pos-card")) {
      const mint = e.target.getAttribute("data-mint");
      if (mint) {
        e.preventDefault();
        location.hash = "#coin/" + encodeURIComponent(mint);
      }
    }
  });

  window.addEventListener("resize", () => requestAnimationFrame(() => drawSpiderConduits(lastAgents)));

  global.SwarmCockpit = { render, renderChartSummary, tickPositionHolds, tickLive };
})(window);
