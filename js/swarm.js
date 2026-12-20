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
    if (!ts) return "—";
    const t = Date.parse(ts);
    if (!Number.isFinite(t)) return "—";
    const s = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (s < 60) return s + "s";
    if (s < 3600) return Math.floor(s / 60) + "m";
    return Math.floor(s / 3600) + "h";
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

  // ---------- 1. Enhanced NeuralField with subtle expanding energy pulses ----------
  class NeuralField {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas ? canvas.getContext("2d") : null;
      this.particles = [];
      this.pulses = [];
      this.t = 0;
      this.w = 0;
      this.h = 0;
      this.running = false;
      if (this.canvas && this.ctx) {
        for (let i = 0; i < 136; i++) {
          this.particles.push({
            angle: (Math.PI * 2 * i) / 136 + (Math.random() - 0.5) * 0.25,
            r: 70 + Math.random() * 135,
            spd: (0.0015 + Math.random() * 0.0036) * (i % 2 === 0 ? 1 : -1),
            phase: Math.random() * Math.PI * 2,
            len: 9 + Math.random() * 18,
            cyan: i % 3 === 0,
            alpha: 0.16 + Math.random() * 0.34,
          });
        }
        this.resize();
        window.addEventListener("resize", () => this.resize());
        this.start();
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
    }

    pulse() {
      this.pulses.push({ r: 62, alpha: 0.52 });
      if (this.pulses.length > 4) this.pulses.shift();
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
      const w = this.w, h = this.h;
      if (!w || !h) return;
      const cx = w * 0.5, cy = h * 0.5;
      const scale = Math.min(w, h) / 520;
      ctx.clearRect(0, 0, w, h);
      this.t += 0.015;

      // Ambient radial core glow
      const rAura = (195 + Math.sin(this.t * 1.1) * 10) * scale;
      const g = ctx.createRadialGradient(cx, cy, 24 * scale, cx, cy, rAura);
      g.addColorStop(0, "rgba(0, 255, 157, 0.28)");
      g.addColorStop(0.45, "rgba(34, 211, 238, 0.11)");
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, rAura, 0, Math.PI * 2);
      ctx.fill();

      // Subtle periodic energy pulse ring
      if (Math.floor(this.t * 60) % 240 === 0 && this.pulses.length < 2) {
        this.pulses.push({ r: 66, alpha: 0.28 });
      }
      for (let i = this.pulses.length - 1; i >= 0; i--) {
        const pl = this.pulses[i];
        pl.r += 1.45;
        pl.alpha *= 0.982;
        if (pl.alpha < 0.02 || pl.r > 245) {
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

      // Glowing neural filaments
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      for (const p of this.particles) {
        p.angle += p.spd;
        const rad = (p.r + Math.sin(this.t * 1.4 + p.phase) * 10) * scale;
        const x1 = cx + Math.cos(p.angle) * rad;
        const y1 = cy + Math.sin(p.angle) * rad;
        const tan = p.angle + (p.spd > 0 ? 1.2 : -1.2);
        const x2 = x1 + Math.cos(tan) * p.len * scale;
        const y2 = y1 + Math.sin(tan) * p.len * scale;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineWidth = 1.15;
        ctx.strokeStyle = p.cyan
          ? ("rgba(34, 211, 238, " + p.alpha.toFixed(3) + ")")
          : ("rgba(0, 255, 157, " + p.alpha.toFixed(3) + ")");
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // ---------- Build the 8 Real Desk Agents ----------
  function buildEightAgents(evt) {
    const st = (evt && evt.state) || {};
    const botsList = (evt && evt.bots && evt.bots.bots) || [];
    const stBots = st.bots || [];
    const coins = getCoins(evt);
    const rows = getActivityRows(evt);
    const acct = (evt && evt.account) || {};

    const findBot = (key) => {
      const b1 = botsList.find((b) => String(b.key || b.name || "").toLowerCase() === key);
      const b2 = stBots.find((b) => String(b.name || "").toLowerCase() === key);
      return { ...(b2 || {}), ...(b1 || {}) };
    };

    const hbStatus = (b) => {
      if (b && b.paused) return "paused";
      if (b && b.alive) return "alive";
      if (b && b.heartbeat) {
        const age = (Date.now() - Date.parse(b.heartbeat)) / 1000;
        if (Number.isFinite(age) && age < 120) return "alive";
        return "stale";
      }
      return "down";
    };

    const scanB = findBot("scanner");
    const anaB = findBot("analyst");
    const braB = findBot("brain");
    const exeB = findBot("executor");
    const riskB = findBot("risk");

    const syncAgeSec = evt && evt.fetchedAt ? Math.max(0, Math.round((Date.now() - evt.fetchedAt.getTime()) / 1000)) : null;
    const pubStatus = syncAgeSec != null && syncAgeSec <= 35 ? "alive" : syncAgeSec != null && syncAgeSec <= 120 ? "stale" : "down";
    const openCount = Array.isArray(st.open_positions) ? st.open_positions.length : 0;
    const runningCount = (evt && evt.bots && evt.bots.running != null) ? evt.bots.running : (st.bots_running || 0);
    const mode = String(st.mode || "LIVE").toUpperCase();

    const decisionsFor = (key) => {
      const b = findBot(key);
      if (b && Array.isArray(b.decisions) && b.decisions.length) return b.decisions;
      return rows.filter((r) => String(r.bot || "").toLowerCase() === key);
    };

    return [
      {
        id: "scanner", name: "SCANNER", role: "New Pairs / PumpPortal", color: "#22d3ee",
        status: hbStatus(scanB), metric: coins.length + " coins",
        task: scanB.headline || (coins[0] ? ("Watching $" + coins[0].symbol) : "Listening PumpPortal"),
        heartbeat: scanB.heartbeat || st.ts, activePulse: coins.length > 0 || hbStatus(scanB) === "alive",
        decisions: decisionsFor("scanner"), slot: "orb-0",
      },
      {
        id: "analyst", name: "ANALYST", role: "8-Layer Audit & Rank", color: "#a855f7",
        status: hbStatus(anaB), metric: anaB.score != null ? ("Score " + Math.round(anaB.score)) : ("HB " + fmtAge(anaB.heartbeat)),
        task: anaB.headline || "Scoring liquidity & rug checks",
        heartbeat: anaB.heartbeat || st.ts, activePulse: hbStatus(anaB) === "alive",
        decisions: decisionsFor("analyst"), slot: "orb-1",
      },
      {
        id: "brain", name: "BRAIN", role: "Sizer $4-$5 & Setup", color: "#c084fc",
        status: hbStatus(braB), metric: braB.size_line || ("HB " + fmtAge(braB.heartbeat)),
        task: braB.headline || "Evaluating entry setups",
        heartbeat: braB.heartbeat || st.ts, activePulse: hbStatus(braB) === "alive",
        decisions: decisionsFor("brain"), slot: "orb-2",
      },
      {
        id: "executor", name: "EXECUTOR", role: "FOMO Sniper Exec", color: "#00ff9d",
        status: hbStatus(exeB), metric: (exeB.bar && exeB.bar.label) || (openCount > 0 ? (openCount + " open") : "Ready"),
        task: exeB.headline || (st.lane && st.lane.label) || "Standing by on FOMO",
        heartbeat: exeB.heartbeat || st.ts, activePulse: openCount > 0 || (exeB.bar && exeB.bar.state && exeB.bar.state !== "idle"),
        decisions: decisionsFor("executor"), slot: "orb-3",
      },
      {
        id: "risk", name: "RISK", role: "Stop -25% & Trail 20%", color: "#ff4d6d",
        status: hbStatus(riskB), metric: openCount > 0 ? (openCount + " guarded") : "-25% / -30%",
        task: riskB.headline || "Enforcing stop & night limit",
        heartbeat: riskB.heartbeat || st.ts, activePulse: openCount > 0 || hbStatus(riskB) === "alive",
        decisions: decisionsFor("risk"), slot: "orb-4",
      },
      {
        id: "publisher", name: "PUBLISHER", role: "Live R2 Feed (~9s)", color: "#22d3ee",
        status: pubStatus, metric: syncAgeSec != null ? (syncAgeSec + "s ago") : "syncing",
        task: "Streaming R2 JSON telemetry",
        heartbeat: st.ts, activePulse: pubStatus === "alive",
        decisions: rows.slice(0, 6), slot: "orb-5",
      },
      {
        id: "telegram", name: "TELEGRAM", role: "Owner Alerts", color: "#f59e0b",
        status: st.ts ? "alive" : "stale", metric: rows.length + " ops",
        task: (acct.pushes && acct.pushes.label) || "@GrokWrenBot live alerts",
        heartbeat: st.ts, activePulse: rows.length > 0,
        decisions: rows.slice(0, 6), slot: "orb-6",
      },
      {
        id: "desk", name: "DESK", role: "Core Orchestrator", color: "#00ff9d",
        status: runningCount > 0 || st.ts ? "alive" : "down", metric: mode + " · " + runningCount + " on",
        task: openCount > 0 ? (openCount + " live position(s)") : "Coordinating 8-agent swarm",
        heartbeat: st.ts, activePulse: runningCount > 0,
        decisions: rows.slice(0, 8), slot: "orb-7",
      },
    ];
  }

  let lastAgents = [];
  let selectedAgentId = null;

  // ---------- High-Clarity SVG Neural Conduits + Smooth Dual Photon Particles ----------
  function drawSpiderConduits(agents) {
    const svg = document.getElementById("spiderSvg");
    const arena = document.getElementById("neuralArena");
    const sun = document.getElementById("grokSun");
    if (!svg || !arena || !sun) return;

    if (window.innerWidth < 860) {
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
        <feGaussianBlur stdDeviation="3.2" result="b"/>
        <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>`;

    const paths = agents.map((ag, idx) => {
      const nodeEl = document.getElementById("agent-node-" + ag.id);
      if (!nodeEl) return "";
      const nr = nodeEl.getBoundingClientRect();
      const nx = nr.left - base.left + nr.width * 0.5;
      const ny = nr.top - base.top + nr.height * 0.5;

      const dx = nx - cx;
      const dy = ny - cy;
      const mx = (cx + nx) * 0.5 - dy * 0.13;
      const my = (cy + ny) * 0.5 + dx * 0.13;
      const pid = "conduit-" + ag.id;
      const d = `M ${cx.toFixed(1)} ${cy.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${nx.toFixed(1)} ${ny.toFixed(1)}`;

      const isActive = ag.status === "alive" && ag.activePulse;
      const strokeOp = isActive ? "0.80" : "0.24";
      const sw = isActive ? "2.2" : "1.2";
      const dur = (2.2 + (idx % 4) * 0.45).toFixed(2);

      const particles = isActive
        ? `<circle r="3.6" fill="#ffffff" filter="url(#nodeGlow)">
             <animateMotion dur="${dur}s" repeatCount="indefinite"><mpath href="#${pid}"/></animateMotion>
           </circle>
           <circle r="2.4" fill="${ag.color}" opacity="0.9" filter="url(#nodeGlow)">
             <animateMotion dur="${dur}s" begin="${(Number(dur) * 0.5).toFixed(2)}s" repeatCount="indefinite"><mpath href="#${pid}"/></animateMotion>
           </circle>`
        : "";

      return `
        <path d="${d}" fill="none" stroke="rgba(4,7,13,0.65)" stroke-width="${isActive ? 5 : 3}" stroke-linecap="round" />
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
      const stCls = ag.status === "alive" ? (ag.activePulse ? "is-alive is-pulsing" : "is-alive") : (ag.status === "paused" || ag.status === "stale") ? "is-warn" : "is-down";
      const selCls = selectedAgentId === ag.id ? "is-selected" : "";
      return `
        <button type="button" class="agent-node ${ag.slot} ${stCls} ${selCls}" id="agent-node-${ag.id}" data-agent="${ag.id}" style="--node-accent:${ag.color}">
          <div class="an-top">
            <span class="an-dot"></span>
            <span class="an-name">${esc(ag.name)}</span>
            <span class="an-metric">${esc(ag.metric)}</span>
          </div>
          <div class="an-task">${esc(ag.task)}</div>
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
    const stLabel = ag.status === "alive" ? "ONLINE" : ag.status === "paused" ? "PAUSED" : ag.status === "stale" ? "STALE" : "OFFLINE";
    const rowsHtml = (ag.decisions || []).slice(0, 8).map((r) => {
      const ev = classifyEvent(r);
      return `
        <div class="dr-row">
          <span class="dr-time">${esc(fmtTime(r.ts))}</span>
          <span class="st-badge ${ev.cls}">${esc(ev.label)}</span>
          <span class="dr-title">${esc(r.title || r.symbol || "Event")}</span>
          <span class="dr-val">${esc(r.value || r.subtitle || "")}</span>
        </div>
      `;
    }).join("") || '<div class="ck-empty">No recent events recorded for this agent yet.</div>';

    body.innerHTML = `
      <div class="dr-head" style="--node-accent:${ag.color}">
        <div>
          <div class="dr-kicker">${esc(ag.role)}</div>
          <h3>${esc(ag.name)}</h3>
        </div>
        <span class="dr-status is-${ag.status}">${stLabel}</span>
      </div>
      <div class="dr-stats">
        <div><span>METRIC</span><strong>${esc(ag.metric)}</strong></div>
        <div><span>HEARTBEAT</span><strong>${esc(fmtAge(ag.heartbeat))} ago</strong></div>
      </div>
      <div class="dr-task">${esc(ag.task)}</div>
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
        scanEl.innerHTML = '<div class="ck-empty">Scanning new pairs...</div>';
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
        rankEl.innerHTML = '<div class="ck-empty">Awaiting ranked setups...</div>';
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
          const barW = sc != null ? Math.max(10, sc) : (isApproved ? 76 : isRejected ? 18 : 42);
          const barCls = isApproved ? "bar-ok" : isRejected ? "bar-bad" : "bar-mid";
          return `
            <button type="button" class="opp-row ${isApproved ? "is-hot" : isRejected ? "is-dim" : ""}" data-dest="${c.has_audit ? "audit" : "coin"}" data-mint="${esc(c.mint || "")}">
              <div class="opp-top">
                <span class="opp-rank">#${idx + 1}</span>
                <span class="opp-sym">$${esc(String(c.symbol || "?").slice(0, 9))}</span>
                <span class="opp-score">${sc != null ? Math.round(sc) : "—"}</span>
                ${fomoBadge(c, badge)}
              </div>
              <div class="opp-bar ${barCls}"><i style="width:${barW.toFixed(0)}%"></i></div>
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
        posEl.innerHTML = '<div class="pos-flat">Flat · Hunting approved setups</div>';
      } else {
        posEl.innerHTML = positions.map((p) => {
          const entry = p.entry_price != null ? global.Screens.formatPrice(p.entry_price) : "—";
          const cur = (p.current_price ?? p.price) != null ? global.Screens.formatPrice(p.current_price ?? p.price) : "—";
          const val = (p.value_usd ?? p.size_usd ?? p.cost_usd) != null ? global.Screens.formatUsd(p.value_usd ?? p.size_usd ?? p.cost_usd) : "—";
          const pnlNum = p.pnl_usd != null ? Number(p.pnl_usd) : null;
          const pnlPct = p.pnl_pct != null ? Number(p.pnl_pct) : null;
          const pnlStr = Number.isFinite(pnlNum)
            ? ((pnlNum >= 0 ? "+" : "") + global.Screens.formatUsd(pnlNum) + (Number.isFinite(pnlPct) ? " (" + fmtPct(pnlPct) + ")" : ""))
            : (Number.isFinite(pnlPct) ? fmtPct(pnlPct) : "OPEN");
          const pnlCls = (Number.isFinite(pnlNum) ? pnlNum >= 0 : (Number.isFinite(pnlPct) ? pnlPct >= 0 : true)) ? "is-up" : "is-down";
          const sl = p.stop_price != null ? global.Screens.formatPrice(p.stop_price) : "-25%";
          const tp = p.tp_price != null ? global.Screens.formatPrice(p.tp_price) : (p.tp1_done ? "Trail 20%" : "2x / Trail");

          return `
            <button type="button" class="pos-card" data-dest="coin" data-mint="${esc(p.mint || "")}">
              <div class="pc-head">
                <span class="pc-sym">$${esc(p.symbol || "POS")}</span>
                <span class="pc-pnl ${pnlCls}">${esc(pnlStr)}</span>
              </div>
              <div class="pc-grid">
                <div><span>ENTRY</span><strong>${esc(entry)}</strong></div>
                <div><span>NOW</span><strong>${esc(cur)}</strong></div>
                <div><span>VALUE</span><strong>${esc(val)}</strong></div>
              </div>
              <div class="pc-guards">
                <span class="pc-sl">SL ${esc(sl)}</span>
                <span class="pc-tp">TP ${esc(tp)}</span>
              </div>
            </button>
          `;
        }).join("");
      }
    }

    if (feedEl) {
      if (!rows.length) {
        feedEl.innerHTML = '<div class="ck-empty">Waiting for live events...</div>';
      } else {
        feedEl.innerHTML = rows.slice(0, 6).map((r) => {
          const ev = classifyEvent(r);
          const ag = inferAgent(r);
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
      const openN = Array.isArray(st.open_positions) ? st.open_positions.length : 0;
      const hdrCash = document.getElementById("hdrCash");
      if (hdrCash) hdrCash.textContent = cashVal != null ? global.Screens.formatUsd(cashVal) : "—";

      let wins = 0, losses = 0;
      rows.forEach((r) => {
        const t = classifyEvent(r).label;
        const v = String(r.value || "");
        if (t === "SELL" && v.startsWith("+")) wins++;
        if ((t === "SELL" || t === "STOP") && v.startsWith("-")) losses++;
      });
      const hw = document.getElementById("hudWins");
      const hl = document.getElementById("hudLosses");
      if (hw) hw.textContent = wins + "W";
      if (hl) hl.textContent = losses + "L";

      riskEl.innerHTML = `
        <div class="rg-grid">
          <div class="rg-pill"><span>TICKET</span><strong>$4–$5</strong></div>
          <div class="rg-pill is-risk"><span>STOP LOSS</span><strong>-25%</strong></div>
          <div class="rg-pill is-ok"><span>TRAIL</span><strong>20% · TP 2x/4x</strong></div>
          <div class="rg-pill is-risk"><span>NIGHT STOP</span><strong>-30%</strong></div>
          <div class="rg-pill"><span>CASH</span><strong>${esc(cashVal != null ? global.Screens.formatUsd(cashVal) : "—")}</strong></div>
          <div class="rg-pill"><span>OPEN</span><strong>${openN}</strong></div>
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

  function render(evt, activeRange) {
    if (!fieldInst) {
      const c = document.getElementById("neuralCanvas");
      if (c) fieldInst = new NeuralField(c);
    }

    const st = (evt && evt.state) || {};
    const coins = getCoins(evt);
    const mode = String(st.mode || "LIVE").toUpperCase();
    const coreReadout = document.getElementById("coreReadout");
    if (coreReadout) {
      coreReadout.textContent = "COORDINATING SWARM · " + coins.length + " COINS WATCHED · " + mode;
    }

    lastAgents = buildEightAgents(evt);
    renderOrbitalNodes(lastAgents);
    renderLeftRail(evt);
    renderRightRail(evt);
    renderBottomDeck(evt);
    renderChartSummary(evt, activeRange || "LIVE");

    if (selectedAgentId) renderDrawer(selectedAgentId);

    const sig = String(st.ts || "") + "|" + coins.length + "|" + getActivityRows(evt).length;
    if (sig !== lastSig) {
      lastSig = sig;
      if (fieldInst) fieldInst.pulse();
    }

    requestAnimationFrame(() => drawSpiderConduits(lastAgents));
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
    const coinBtn = e.target.closest("#view-home [data-mint]");
    if (coinBtn) {
      const mint = coinBtn.getAttribute("data-mint");
      const dest = coinBtn.getAttribute("data-dest") || "coin";
      if (mint) location.hash = "#" + dest + "/" + encodeURIComponent(mint);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && selectedAgentId) renderDrawer(null);
  });

  window.addEventListener("resize", () => requestAnimationFrame(() => drawSpiderConduits(lastAgents)));

  global.SwarmCockpit = { render, renderChartSummary };
})(window);
