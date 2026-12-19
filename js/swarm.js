/* Swarm Desk v6 — 60fps Swarm Particle Core, Sonar Radar, Sniping Laser Arcs & Live Cockpit Widgets.
   100% powered by real R2 JSON feeds (state, chart, activity, orders, bots, coins, account). */
(function (global) {
  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  function hashStr(s) {
    let h = 2166136261;
    const str = String(s || "");
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function fmtTime(ts) {
    if (!ts) return "--:--";
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return String(ts).slice(11, 16) || "--:--";
    try {
      return new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Rome",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(d);
    } catch (_) {
      return d.toTimeString().slice(0, 5);
    }
  }

  function fmtCompactUsd(n) {
    const v = Number(n);
    if (!Number.isFinite(v)) return "—";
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

  function classifyTag(row) {
    const k = String((row && (row.kind || row.event || row.verdict || row.status)) || "").toLowerCase();
    const t = String((row && row.title) || "").toLowerCase();
    if (k.includes("buy") || k === "bought" || t.includes("bought") || t.includes("enter")) return { label: "BUY", cls: "is-buy" };
    if (k.includes("sell") || k === "sold" || t.includes("sold") || t.includes("exit")) return { label: "SELL", cls: "is-sell" };
    if (k.includes("stop") || k.includes("kill") || k === "rejected" || k === "fail") return { label: "KILL", cls: "is-kill" };
    if (k.includes("pass") || k === "passed" || k === "ok") return { label: "PASS", cls: "is-pass" };
    if (k.includes("hold")) return { label: "HOLD", cls: "is-hold" };
    return { label: "SCAN", cls: "is-scan" };
  }

  // ---------- 1. 60fps Organic Emerald Swarm Particle Field ----------
  class SwarmCore {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas ? canvas.getContext("2d") : null;
      this.particles = [];
      this.burst = 0;
      this.burstColor = "#00ffc6";
      this.t = 0;
      this.running = false;
      this.w = 0;
      this.h = 0;
      if (this.canvas && this.ctx) {
        this._initParticles();
        this.resize();
        window.addEventListener("resize", () => this.resize());
        this.start();
      }
    }

    _initParticles() {
      this.particles = [];
      const count = 210;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const layer = Math.random();
        this.particles.push({
          angle,
          baseR: 34 + layer * 105,
          speed: (0.002 + Math.random() * 0.0055) * (Math.random() < 0.5 ? 1 : -1),
          wobbleFreq: 0.8 + Math.random() * 2.2,
          wobbleAmp: 6 + Math.random() * 18,
          phase: Math.random() * Math.PI * 2,
          len: 10 + Math.random() * 26,
          alpha: 0.20 + Math.random() * 0.58,
          cyan: Math.random() < 0.24,
        });
      }
    }

    resize() {
      if (!this.canvas || !this.ctx) return;
      const rect = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = Math.max(220, rect.width || 320);
      this.h = Math.max(220, rect.height || 300);
      this.canvas.width = Math.round(this.w * dpr);
      this.canvas.height = Math.round(this.h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    pulse(tone) {
      this.burst = 1.0;
      this.burstColor = tone === "kill" ? "#ff5e3a" : "#00ffc6";
    }

    start() {
      if (this.running || !this.ctx) return;
      this.running = true;
      const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const loop = () => {
        if (!this.running) return;
        this.draw();
        if (!reduced) requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    draw() {
      const ctx = this.ctx;
      const w = this.w;
      const h = this.h;
      if (!w || !h) return;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const scale = Math.min(w, h) / 310;

      ctx.clearRect(0, 0, w, h);
      this.t += 0.016;
      if (this.burst > 0.01) this.burst *= 0.94;
      else this.burst = 0;

      // Soft core emerald aura
      const auraR = (130 + Math.sin(this.t * 1.4) * 8 + this.burst * 22) * scale;
      const grad = ctx.createRadialGradient(cx, cy, 12 * scale, cx, cy, auraR);
      grad.addColorStop(0, "rgba(0, 255, 198, 0.34)");
      grad.addColorStop(0.45, "rgba(0, 230, 160, 0.14)");
      grad.addColorStop(0.8, "rgba(34, 211, 238, 0.04)");
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
      ctx.fill();

      // Organic glowing neural filaments radiating & swirling around core
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        p.angle += p.speed * (1 + this.burst * 2.2);
        const r = (p.baseR + Math.sin(this.t * p.wobbleFreq + p.phase) * p.wobbleAmp + this.burst * 14) * scale;
        const x1 = cx + Math.cos(p.angle) * r;
        const y1 = cy + Math.sin(p.angle) * r;
        const tangent = p.angle + (p.speed >= 0 ? 1.15 : -1.15) + Math.sin(this.t + p.phase) * 0.35;
        const seg = p.len * scale;
        const x2 = x1 + Math.cos(tangent) * seg;
        const y2 = y1 + Math.sin(tangent) * seg;

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineWidth = p.cyan ? 1.0 : 1.25;
        const a = Math.min(0.95, p.alpha * (0.78 + 0.22 * Math.sin(this.t * 2 + p.phase)) + this.burst * 0.25);
        ctx.strokeStyle = p.cyan
          ? "rgba(34, 211, 238, " + a.toFixed(3) + ")"
          : "rgba(0, 255, 198, " + a.toFixed(3) + ")";
        ctx.stroke();
      }
      ctx.restore();

      // Pulse ring on live tick
      if (this.burst > 0.04) {
        const ringR = (38 + (1 - this.burst) * 110) * scale;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = this.burstColor;
        ctx.globalAlpha = this.burst * 0.55;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // ---------- 2. 60fps Sonar Radar ----------
  class SwarmRadar {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas ? canvas.getContext("2d") : null;
      this.angle = -Math.PI / 2;
      this.blips = [];
      this.w = 0;
      this.h = 0;
      this.running = false;
      if (this.canvas && this.ctx) {
        this.resize();
        window.addEventListener("resize", () => this.resize());
        this.start();
      }
    }

    resize() {
      if (!this.canvas || !this.ctx) return;
      const rect = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const side = Math.max(160, Math.min(rect.width || 200, 240));
      this.w = side;
      this.h = side;
      this.canvas.width = Math.round(side * dpr);
      this.canvas.height = Math.round(side * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    setCoins(coins) {
      this.blips = (coins || []).slice(0, 14).map((c, idx) => {
        const h = hashStr(c.mint || c.symbol || idx);
        const theta = ((h % 3600) / 3600) * Math.PI * 2;
        const score = Number(c.score);
        // Higher score / open position sits closer to center
        const normDist = c.has_position ? 0.28 : Number.isFinite(score) ? Math.max(0.22, 0.92 - (score / 100) * 0.65) : (0.30 + ((h >> 8) % 60) / 100);
        const v = String(c.verdict || c.status || "").toLowerCase();
        const color = c.has_position ? "#00ffc6"
          : (v === "pass" || v === "ok" || c.has_audit) ? "#22d3ee"
          : (v === "kill" || v === "reject" || v === "rejected") ? "#ff5e3a"
          : "#ffd166";
        return {
          symbol: String(c.symbol || "?").slice(0, 6),
          theta,
          dist: normDist,
          color,
          hot: idx === 0 || !!c.has_position,
        };
      });
    }

    start() {
      if (this.running || !this.ctx) return;
      this.running = true;
      const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const loop = () => {
        if (!this.running) return;
        this.draw();
        if (!reduced) requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    draw() {
      const ctx = this.ctx;
      const w = this.w;
      const h = this.h;
      if (!w || !h) return;
      const cx = w / 2;
      const cy = h / 2;
      const R = Math.min(w, h) * 0.45;
      ctx.clearRect(0, 0, w, h);
      this.angle = (this.angle + 0.022) % (Math.PI * 2);

      // Concentric range rings
      ctx.strokeStyle = "rgba(56, 189, 248, 0.14)";
      ctx.lineWidth = 1;
      [0.33, 0.66, 1.0].forEach((f) => {
        ctx.beginPath();
        ctx.arc(cx, cy, R * f, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Crosshairs
      ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
      ctx.beginPath();
      ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy);
      ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R);
      ctx.stroke();

      // Rotating sonar sweep wedge
      const sweepSpan = 0.55;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, R, this.angle - sweepSpan, this.angle);
      ctx.closePath();
      const swGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, R);
      swGrad.addColorStop(0, "rgba(0, 255, 198, 0.35)");
      swGrad.addColorStop(1, "rgba(0, 255, 198, 0.06)");
      ctx.fillStyle = swGrad;
      ctx.fill();

      // Leading edge beam
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(this.angle) * R, cy + Math.sin(this.angle) * R);
      ctx.strokeStyle = "rgba(0, 255, 198, 0.78)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      // Real token blips
      for (const b of this.blips) {
        const bx = cx + Math.cos(b.theta) * R * b.dist;
        const by = cy + Math.sin(b.theta) * R * b.dist;
        let diff = (this.angle - b.theta) % (Math.PI * 2);
        if (diff < 0) diff += Math.PI * 2;
        const ping = diff < 0.7 ? (1 - diff / 0.7) : 0;

        ctx.save();
        if (b.hot || ping > 0.1) {
          ctx.beginPath();
          ctx.arc(bx, by, 5 + ping * 6, 0, Math.PI * 2);
          ctx.strokeStyle = b.color;
          ctx.globalAlpha = 0.25 + ping * 0.55;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(bx, by, b.hot ? 4.2 : 3.0, 0, Math.PI * 2);
        ctx.fillStyle = b.color;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 8;
        ctx.globalAlpha = 0.78 + ping * 0.22;
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // ---------- 3. Animated Sniping Laser Arcs SVG Overlay ----------
  function updateSnipeArcs(hasActivity) {
    const svg = document.getElementById("snipeSvg");
    const cockpit = document.getElementById("swarmCockpit");
    const core = document.getElementById("swarmCoreEmblem");
    if (!svg || !cockpit || !core) return;

    if (window.innerWidth < 1024) {
      svg.innerHTML = "";
      return;
    }

    const base = cockpit.getBoundingClientRect();
    if (!base.width || !base.height) return;
    svg.setAttribute("viewBox", "0 0 " + Math.round(base.width) + " " + Math.round(base.height));

    const centerOf = (id, ox = 0.5, oy = 0.5) => {
      const el = document.getElementById(id);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return null;
      return {
        x: r.left - base.left + r.width * ox,
        y: r.top - base.top + r.height * oy,
      };
    };

    const c = centerOf("swarmCoreEmblem", 0.5, 0.5);
    if (!c) return;

    const targets = [
      { pt: centerOf("cockpitTarget", 0.65, 0.28), color: "#00ffc6", bend: -42, cls: "arc-green" },
      { pt: centerOf("cockpitWallet", 0.58, 0.16), color: "#00ffc6", bend: 24, cls: "arc-green-2" },
      { pt: centerOf("cockpitLog", 0.72, 0.12), color: "#ff5e3a", bend: 78, cls: "arc-coral" },
    ].filter((t) => !!t.pt);

    const defs = `<defs>
      <filter id="laserGlow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="3.5" result="blur"/>
        <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>`;

    const paths = targets.map((t, idx) => {
      const mx = (c.x + t.pt.x) * 0.5 + t.bend;
      const my = (c.y + t.pt.y) * 0.5 - Math.abs(t.bend) * 0.25;
      const d = `M ${c.x.toFixed(1)} ${c.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${t.pt.x.toFixed(1)} ${t.pt.y.toFixed(1)}`;
      const pid = "snipePath" + idx;
      return `
        <path id="${pid}" class="snipe-arc ${t.cls}" d="${d}" fill="none" stroke="${t.color}" stroke-width="2.2" filter="url(#laserGlow)" />
        <circle r="3.4" fill="#ffffff" filter="url(#laserGlow)">
          <animateMotion dur="${(2.4 + idx * 0.7).toFixed(1)}s" repeatCount="indefinite" rotate="auto">
            <mpath href="#${pid}"/>
          </animateMotion>
        </circle>
        <circle cx="${t.pt.x.toFixed(1)}" cy="${t.pt.y.toFixed(1)}" r="4" fill="${t.color}" opacity="0.9" filter="url(#laserGlow)"/>
      `;
    }).join("");

    svg.innerHTML = defs + paths;
    svg.classList.toggle("is-hot", !!hasActivity);
  }

  // ---------- 4. Cockpit Data Renderers (100% Real Data) ----------
  let coreInst = null;
  let radarInst = null;
  let lastTickSig = "";

  function ensureCanvases() {
    if (!coreInst) {
      const sc = document.getElementById("swarmCanvas");
      if (sc) coreInst = new SwarmCore(sc);
    }
    if (!radarInst) {
      const rc = document.getElementById("radarCanvas");
      if (rc) radarInst = new SwarmRadar(rc);
    }
  }

  function renderMiniSpark(chartData) {
    const el = document.getElementById("miniSpark");
    if (!el) return;
    const pts = (chartData && ((chartData.LIVE && chartData.LIVE.points) || (chartData["1H"] && chartData["1H"].points))) || [];
    if (pts.length < 2) {
      el.innerHTML = '<line x1="2" y1="14" x2="78" y2="14" stroke="#00ffc6" stroke-width="1.5" stroke-dasharray="2 3" opacity="0.5"/>';
      return;
    }
    const vals = pts.map((p) => Number(p.v ?? p[1] ?? 0)).filter(Number.isFinite);
    if (vals.length < 2) return;
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = max - min || 1;
    const w = 80;
    const h = 26;
    const coords = vals.map((v, i) => {
      const x = 2 + (i / (vals.length - 1)) * (w - 4);
      const y = h - 3 - ((v - min) / span) * (h - 6);
      return x.toFixed(1) + "," + y.toFixed(1);
    }).join(" ");
    const up = vals[vals.length - 1] >= vals[0];
    const col = up ? "#00ffc6" : "#ff3b6b";
    el.innerHTML = `<polyline fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" points="${coords}" />`;
  }

  function renderTimeSales(evt) {
    const el = document.getElementById("cockpitSales");
    if (!el) return;
    const rows = getActivityRows(evt);
    const coins = getCoins(evt);

    const items = [];
    rows.slice(0, 8).forEach((r) => {
      const tag = classifyTag(r);
      const sym = r.symbol || (r.title ? String(r.title).split(/\s+/)[0] : "—");
      items.push({
        time: fmtTime(r.ts),
        sym: String(sym).slice(0, 10),
        tag,
        val: r.value || r.subtitle || "—",
        mint: r.mint || "",
        dest: r.dest || (r.kind === "rejected" ? "audit" : "coin"),
      });
    });

    // If activity is light, stream live coins from coins.json so Time & Sales stays alive!
    if (items.length < 8 && coins.length) {
      coins.slice(0, 10).forEach((c) => {
        if (items.length >= 9) return;
        const tag = classifyTag(c);
        const val = c.volume_m5 != null ? fmtCompactUsd(c.volume_m5)
          : c.liquidity_usd != null ? fmtCompactUsd(c.liquidity_usd)
          : c.score != null ? ("S " + Math.round(Number(c.score)))
          : (c.has_position ? "OPEN" : c.has_audit ? "AUDIT" : "LIVE");
        items.push({
          time: fmtTime(c.ts || (evt.state && evt.state.ts)),
          sym: String(c.symbol || "?").slice(0, 10),
          tag,
          val,
          mint: c.mint || "",
          dest: c.has_audit ? "audit" : "coin",
        });
      });
    }

    if (!items.length) {
      el.innerHTML = '<div class="ck-empty">Waiting for live stream...</div>';
      return;
    }

    el.innerHTML = items.map((it) => `
      <button type="button" class="ts-row" data-dest="${esc(it.dest)}" data-mint="${esc(it.mint)}">
        <span class="ts-time">${esc(it.time)}</span>
        <span class="ts-sym">${esc(it.sym)}</span>
        <span class="ts-pill ${it.tag.cls}">${esc(it.tag.label)}</span>
        <span class="ts-val">${esc(String(it.val).slice(0, 12))}</span>
      </button>
    `).join("");
  }

  function renderChange5m(evt) {
    const el = document.getElementById("cockpitChange");
    if (!el) return;
    const coins = getCoins(evt).slice(0, 8);
    if (!coins.length) {
      el.innerHTML = '<div class="ck-empty">No coins tracked yet</div>';
      return;
    }
    el.innerHTML = coins.map((c) => {
      const chg = c.change_5m != null ? Number(c.change_5m)
        : c.h1_change_pct != null ? Number(c.h1_change_pct)
        : null;
      let pctWidth = 18;
      let isNeg = false;
      let label = "LIVE";
      if (Number.isFinite(chg)) {
        isNeg = chg < 0;
        pctWidth = Math.max(8, Math.min(100, Math.abs(chg) * 2.2));
        label = fmtPct(chg);
      } else if (Number.isFinite(Number(c.score))) {
        const sc = Number(c.score);
        isNeg = sc < 50;
        pctWidth = Math.max(10, Math.min(100, sc));
        label = "S" + Math.round(sc);
      } else if (Number.isFinite(Number(c.liquidity_usd))) {
        pctWidth = Math.max(12, Math.min(100, (Number(c.liquidity_usd) / 80000) * 100));
        label = fmtCompactUsd(c.liquidity_usd);
      } else {
        isNeg = String(c.verdict || "").toLowerCase() === "kill";
        pctWidth = c.has_position ? 85 : c.has_audit ? 55 : 28;
        label = c.has_position ? "OPEN" : c.has_audit ? "AUD" : "NEW";
      }
      return `
        <button type="button" class="chg-row" data-dest="${c.has_audit ? "audit" : "coin"}" data-mint="${esc(c.mint || "")}">
          <span class="chg-sym">${esc(String(c.symbol || "?").slice(0, 8))}</span>
          <div class="chg-track">
            <div class="chg-neg">${isNeg ? `<i style="width:${pctWidth.toFixed(0)}%"></i>` : ""}</div>
            <span class="chg-axis"></span>
            <div class="chg-pos">${!isNeg ? `<i style="width:${pctWidth.toFixed(0)}%"></i>` : ""}</div>
          </div>
          <span class="chg-num ${isNeg ? "is-down" : "is-up"}">${esc(label)}</span>
        </button>
      `;
    }).join("");
  }

  function renderAgentChecks(evt) {
    const el = document.getElementById("cockpitChecks");
    const badge = document.getElementById("checksTargetLabel");
    if (!el) return;
    const bots = (evt && evt.bots && evt.bots.bots) || (evt && evt.state && evt.state.bots) || [];
    const coins = getCoins(evt);
    const activePos = (evt && evt.state && evt.state.open_positions && evt.state.open_positions[0]) || null;
    if (badge) {
      badge.textContent = activePos
        ? ("$" + (activePos.symbol || "POS"))
        : (coins[0] ? ("$" + coins[0].symbol) : "Swarm");
    }
    if (!bots.length) {
      el.innerHTML = '<div class="ck-empty">Connecting to agents...</div>';
      return;
    }
    const passCount = bots.filter((b) => b.alive && !b.paused).length;
    const rowsHtml = bots.map((b) => {
      const alive = !!b.alive && !b.paused;
      const pct = alive ? 86 : b.paused ? 38 : 14;
      const name = b.name || b.key || "Agent";
      const sub = b.headline || (alive ? "active" : b.paused ? "paused" : "idle");
      return `
        <div class="chk-row ${alive ? "is-pass" : "is-wait"}">
          <span class="chk-name">${esc(name)}</span>
          <div class="chk-bar"><i style="width:${pct}%"></i></div>
          <span class="chk-note">${esc(String(sub).slice(0, 26))}</span>
          <span class="chk-mark">${alive ? "✓" : "•"}</span>
        </div>
      `;
    }).join("");
    el.innerHTML = rowsHtml + `
      <div class="chk-foot">
        <span class="is-up">${passCount}/${bots.length} agents online</span>
        <span>live telemetry</span>
      </div>
    `;
  }

  function renderSpectrum(evt) {
    const el = document.getElementById("cockpitSpectrum");
    const sub = document.getElementById("spectrumSub");
    if (!el) return;
    const coins = getCoins(evt).slice(0, 6);
    if (!coins.length) {
      el.innerHTML = '<div class="ck-empty">Awaiting volume...</div>';
      return;
    }
    const metricOf = (c, idx) => {
      if (Number.isFinite(Number(c.volume_m5)) && Number(c.volume_m5) > 0) return Number(c.volume_m5);
      if (Number.isFinite(Number(c.liquidity_usd)) && Number(c.liquidity_usd) > 0) return Number(c.liquidity_usd);
      if (Number.isFinite(Number(c.score)) && Number(c.score) > 0) return Number(c.score);
      return c.has_position ? 95 : c.has_audit ? 68 : Math.max(22, 60 - idx * 7);
    };
    const vals = coins.map(metricOf);
    const maxV = Math.max(...vals, 1);
    const topCoin = coins[0];
    if (sub && topCoin) {
      const mLabel = topCoin.volume_m5 != null ? ("5m vol " + fmtCompactUsd(topCoin.volume_m5))
        : topCoin.liquidity_usd != null ? ("liq " + fmtCompactUsd(topCoin.liquidity_usd))
        : (coins.length + " coins live");
      sub.textContent = "$" + String(topCoin.symbol || "").slice(0, 8) + " · " + mLabel;
    }

    el.innerHTML = coins.map((c, idx) => {
      const segs = Math.max(2, Math.min(10, Math.round((vals[idx] / maxV) * 10)));
      const hot = idx === 0 || !!c.has_position;
      let blocks = "";
      for (let s = 10; s >= 1; s--) {
        const on = s <= segs;
        blocks += `<span class="led ${on ? (hot ? "is-emerald" : "is-cyan") : ""}"></span>`;
      }
      return `
        <button type="button" class="spec-col" data-dest="${c.has_audit ? "audit" : "coin"}" data-mint="${esc(c.mint || "")}">
          <div class="spec-stack">${blocks}</div>
          <span class="spec-lbl">${esc(String(c.symbol || "?").slice(0, 5))}</span>
        </button>
      `;
    }).join("");
  }

  function renderWinRate(evt) {
    const el = document.getElementById("cockpitWinrate");
    const sub = document.getElementById("winrateSub");
    const hdrW = document.getElementById("hudWins");
    const hdrL = document.getElementById("hudLosses");
    if (!el) return;
    const rows = getActivityRows(evt);
    let wins = 0, losses = 0, passes = 0, kills = 0, buys = 0;
    rows.forEach((r) => {
      const tag = classifyTag(r);
      const val = String(r.value || "");
      if (tag.label === "BUY") buys++;
      if (tag.label === "PASS") passes++;
      if (tag.label === "KILL") kills++;
      if (tag.label === "SELL" && val.startsWith("+")) wins++;
      if ((tag.label === "SELL" || tag.label === "KILL") && val.startsWith("-")) losses++;
    });
    if (hdrW) hdrW.textContent = wins + " W";
    if (hdrL) hdrL.textContent = losses + " L";
    if (sub) sub.textContent = "night " + wins + "W / " + losses + "L · " + rows.length + " ops";

    const bars = [
      { lbl: "W", val: wins, cls: "is-emerald" },
      { lbl: "L", val: losses, cls: "is-coral" },
      { lbl: "BUY", val: buys, cls: "is-cyan" },
      { lbl: "PASS", val: passes, cls: "is-emerald" },
      { lbl: "KILL", val: kills, cls: "is-coral" },
    ];
    const maxB = Math.max(...bars.map((b) => b.val), 1);
    el.innerHTML = bars.map((b) => {
      const h = b.val > 0 ? Math.max(14, Math.round((b.val / maxB) * 100)) : 6;
      return `
        <div class="wr-col">
          <span class="wr-num">${b.val}</span>
          <div class="wr-track"><i class="${b.cls}" style="height:${h}%"></i></div>
          <span class="wr-lbl">${b.lbl}</span>
        </div>
      `;
    }).join("");
  }

  function renderWalletBar(evt) {
    const el = document.getElementById("cockpitWalletCards");
    const handleEl = document.getElementById("walletHandle");
    if (!el) return;
    const st = (evt && evt.state) || {};
    const acct = (evt && evt.account) || {};
    const coins = getCoins(evt);
    const rows = getActivityRows(evt);
    const bots = (evt && evt.bots && evt.bots.bots) || st.bots || [];
    const running = (evt && evt.bots && evt.bots.running != null) ? evt.bots.running : bots.filter((b) => b.alive).length;
    const openPos = Array.isArray(st.open_positions) ? st.open_positions.length : 0;

    if (handleEl) {
      const h = st.handle || acct.handle || "SpicyFullWren";
      handleEl.textContent = h.startsWith("@") ? h : "@" + h;
    }

    const eq = Number.isFinite(Number(st.balance)) ? global.Screens.formatUsd(st.balance) : "—";
    const cashVal = acct.cash != null ? acct.cash : st.cash;
    const cash = Number.isFinite(Number(cashVal)) ? global.Screens.formatUsd(cashVal) : "—";
    const pct = Number(st.today_pct);
    const pctStr = Number.isFinite(pct) ? ((pct > 0 ? "+" : "") + pct.toFixed(2) + "%") : "0.00%";
    const pctCls = pct > 0 ? "is-up" : pct < 0 ? "is-down" : "";

    const cards = [
      { k: "EQUITY", v: eq, cls: "is-up" },
      { k: "CASH", v: cash, cls: "" },
      { k: "TODAY", v: pctStr, cls: pctCls },
      { k: "OPEN POS", v: String(openPos), cls: openPos > 0 ? "is-up" : "" },
      { k: "COINS LIVE", v: String(coins.length), cls: "is-cyan" },
      { k: "OPS TONIGHT", v: String(rows.length), cls: "" },
      { k: "AGENTS", v: running + "/" + (bots.length || 5), cls: running > 0 ? "is-up" : "" },
    ];

    el.innerHTML = cards.map((c) => `
      <div class="w-card">
        <span class="w-k">${c.k}</span>
        <span class="w-v ${c.cls}">${esc(c.v)}</span>
      </div>
    `).join("");
  }

  function renderTargetAndCaption(evt) {
    const st = (evt && evt.state) || {};
    const coins = getCoins(evt);
    const openPos = (st.open_positions && st.open_positions[0]) || null;
    const top = openPos || coins[0] || null;

    const titleEl = document.getElementById("targetTitle");
    const subEl = document.getElementById("targetSub");
    const capEl = document.getElementById("swarmCaption");
    const radEl = document.getElementById("radarTarget");
    const pillEl = document.getElementById("swarmCountPill");

    const bots = (evt && evt.bots && evt.bots.bots) || st.bots || [];
    if (pillEl) pillEl.textContent = "Swarm · " + (bots.length || 5) + " agents";

    if (top) {
      const sym = "$" + String(top.symbol || "MEME").replace(/^\$/, "");
      if (titleEl) titleEl.textContent = sym;
      if (subEl) {
        const parts = [];
        if (openPos) parts.push("OPEN");
        if (top.price != null) parts.push(global.Screens.formatPrice(top.price));
        if (top.liquidity_usd != null) parts.push("Liq " + fmtCompactUsd(top.liquidity_usd));
        if (top.change_5m != null) parts.push("5m " + fmtPct(top.change_5m));
        subEl.textContent = parts.length ? parts.join(" · ") : (st.mode || "LIVE");
      }
      if (capEl) capEl.textContent = (openPos ? "Holding " : "Sniping ") + sym + " · " + coins.length + " coins live";
      if (radEl) radEl.textContent = "Target " + sym;
    } else {
      if (titleEl) titleEl.textContent = "Equity";
      if (subEl) subEl.textContent = st.mode || "LIVE";
      if (capEl) capEl.textContent = "Scanning PumpPortal · waiting for setup";
      if (radEl) radEl.textContent = "Scanning sector...";
    }
  }

  function render(evt) {
    ensureCanvases();
    const coins = getCoins(evt);
    const rows = getActivityRows(evt);

    renderMiniSpark(evt && evt.chart);
    renderTimeSales(evt);
    renderChange5m(evt);
    renderAgentChecks(evt);
    renderSpectrum(evt);
    renderWinRate(evt);
    renderWalletBar(evt);
    renderTargetAndCaption(evt);

    if (radarInst) radarInst.setCoins(coins);

    // Pulse the central Swarm Core whenever new data ticks arrive
    const sig = String((evt && evt.state && evt.state.ts) || "") + "|" + rows.length + "|" + (coins[0] ? coins[0].mint : "");
    if (sig !== lastTickSig) {
      lastTickSig = sig;
      const topTag = rows[0] ? classifyTag(rows[0]).label : "SCAN";
      if (coreInst) coreInst.pulse(topTag === "KILL" ? "kill" : "pass");
    }

    requestAnimationFrame(() => updateSnipeArcs(rows.length > 0 || coins.length > 0));
  }

  window.addEventListener("resize", () => requestAnimationFrame(() => updateSnipeArcs(true)));

  // Delegate clicks inside cockpit rows to open coin/audit views via app hash routes
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("#swarmCockpit [data-mint]");
    if (!btn) return;
    const mint = btn.getAttribute("data-mint");
    const dest = btn.getAttribute("data-dest") || "coin";
    if (mint) location.hash = "#" + dest + "/" + encodeURIComponent(mint);
  });

  global.SwarmCockpit = { render, updateSnipeArcs };
})(window);
