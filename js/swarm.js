/* Swarm Core v7 — Central Grok Core + 8 Real Desk Agent Nodes + Neural Spider Conduits + Interactive Drawer.
   100% powered by real R2 JSON data (state, bots, activity, coins, orders, account, chart). */
(function (global) {
  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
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

  function getOrders(evt) {
    const ord = evt && evt.orders;
    if (!ord) return [];
    if (Array.isArray(ord)) return ord;
    if (Array.isArray(ord.orders)) return ord.orders;
    if (Array.isArray(ord.rows)) return ord.rows;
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

  // ---------- Ambient Energy Filaments behind the Central Grok Core ----------
  class NeuralField {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas ? canvas.getContext("2d") : null;
      this.particles = [];
      this.t = 0;
      this.burst = 0;
      this.w = 0;
      this.h = 0;
      this.running = false;
      if (this.canvas && this.ctx) {
        for (let i = 0; i < 120; i++) {
          this.particles.push({
            angle: (Math.PI * 2 * i) / 120 + (Math.random() - 0.5) * 0.3,
            r: 58 + Math.random() * 115,
            spd: (0.0018 + Math.random() * 0.004) * (i % 2 === 0 ? 1 : -1),
            phase: Math.random() * Math.PI * 2,
            len: 8 + Math.random() * 18,
            cyan: i % 3 === 0,
            alpha: 0.14 + Math.random() * 0.34,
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
      this.w = Math.max(260, rect.width || 560);
      this.h = Math.max(260, rect.height || 520);
      this.canvas.width = Math.round(this.w * dpr);
      this.canvas.height = Math.round(this.h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    pulse() { this.burst = 1.0; }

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
      const scale = Math.min(w, h) / 480;
      ctx.clearRect(0, 0, w, h);
      this.t += 0.015;
      if (this.burst > 0.01) this.burst *= 0.93; else this.burst = 0;

      // Central core radial glow
      const rAura = (165 + Math.sin(this.t * 1.2) * 8 + this.burst * 24) * scale;
      const g = ctx.createRadialGradient(cx, cy, 18 * scale, cx, cy, rAura);
      g.addColorStop(0, "rgba(0, 255, 157, 0.24)");
      g.addColorStop(0.45, "rgba(34, 211, 238, 0.10)");
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, rAura, 0, Math.PI * 2);
      ctx.fill();

      // Subtle swirling neural energy filaments
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      for (const p of this.particles) {
        p.angle += p.spd * (1 + this.burst * 2);
        const rad = (p.r + Math.sin(this.t * 1.6 + p.phase) * 10 + this.burst * 10) * scale;
        const x1 = cx + Math.cos(p.angle) * rad;
        const y1 = cy + Math.sin(p.angle) * rad;
        const tan = p.angle + (p.spd > 0 ? 1.2 : -1.2);
        const x2 = x1 + Math.cos(tan) * p.len * scale;
        const y2 = y1 + Math.sin(tan) * p.len * scale;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineWidth = 1.1;
        const a = Math.min(0.85, p.alpha + this.burst * 0.2);
        ctx.strokeStyle = p.cyan ? ("rgba(34, 211, 238, " + a.toFixed(3) + ")") : ("rgba(0, 255, 157, " + a.toFixed(3) + ")");
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // ---------- Build the 8 Real Desk Agents from Live R2 Data ----------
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
        id: "scanner",
        name: "SCANNER",
        role: "New Pairs / PumpPortal",
        color: "#22d3ee",
        status: hbStatus(scanB),
        metric: coins.length + " coins",
        task: scanB.headline || (coins[0] ? ("Watching $" + coins[0].symbol) : "Listening PumpPortal"),
        heartbeat: scanB.heartbeat || st.ts,
        activePulse: coins.length > 0 || hbStatus(scanB) === "alive",
        decisions: decisionsFor("scanner"),
        slot: "orb-0",
      },
      {
        id: "analyst",
        name: "ANALYST",
        role: "8-Layer Audit & Rank",
        color: "#a855f7",
        status: hbStatus(anaB),
        metric: anaB.score != null ? ("Score " + Math.round(anaB.score)) : ("HB " + fmtAge(anaB.heartbeat)),
        task: anaB.headline || "Scoring liquidity & rug checks",
        heartbeat: anaB.heartbeat || st.ts,
        activePulse: hbStatus(anaB) === "alive",
        decisions: decisionsFor("analyst"),
        slot: "orb-1",
      },
      {
        id: "brain",
        name: "BRAIN",
        role: "Sizer $4-$5 & Setup",
        color: "#c084fc",
        status: hbStatus(braB),
        metric: braB.size_line || ("HB " + fmtAge(braB.heartbeat)),
        task: braB.headline || "Evaluating entry setups",
        heartbeat: braB.heartbeat || st.ts,
        activePulse: hbStatus(braB) === "alive",
        decisions: decisionsFor("brain"),
        slot: "orb-2",
      },
      {
        id: "executor",
        name: "EXECUTOR",
        role: "FOMO Sniper Exec",
        color: "#00ff9d",
        status: hbStatus(exeB),
        metric: (exeB.bar && exeB.bar.label) || (openCount > 0 ? (openCount + " open") : "Ready"),
        task: exeB.headline || (st.lane && st.lane.label) || "Standing by on FOMO",
        heartbeat: exeB.heartbeat || st.ts,
        activePulse: openCount > 0 || (exeB.bar && exeB.bar.state && exeB.bar.state !== "idle"),
        decisions: decisionsFor("executor"),
        slot: "orb-3",
      },
      {
        id: "risk",
        name: "RISK",
        role: "Stop -25% & Trail 20%",
        color: "#ff4d6d",
        status: hbStatus(riskB),
        metric: openCount > 0 ? (openCount + " guarded") : "-25% / -30%",
        task: riskB.headline || "Enforcing stop & night limit",
        heartbeat: riskB.heartbeat || st.ts,
        activePulse: openCount > 0 || hbStatus(riskB) === "alive",
        decisions: decisionsFor("risk"),
        slot: "orb-4",
      },
      {
        id: "publisher",
        name: "PUBLISHER",
        role: "Live R2 Feed (~9s)",
        color: "#22d3ee",
        status: pubStatus,
        metric: syncAgeSec != null ? (syncAgeSec + "s ago") : "syncing",
        task: "Streaming R2 JSON telemetry",
        heartbeat: st.ts,
        activePulse: pubStatus === "alive",
        decisions: rows.slice(0, 6),
        slot: "orb-5",
      },
      {
        id: "telegram",
        name: "TELEGRAM",
        role: "Owner Alerts",
        color: "#f59e0b",
        status: st.ts ? "alive" : "stale",
        metric: rows.length + " ops",
        task: (acct.pushes && acct.pushes.label) || "@GrokWrenBot live alerts",
        heartbeat: st.ts,
        activePulse: rows.length > 0,
        decisions: rows.slice(0, 6),
        slot: "orb-6",
      },
      {
        id: "desk",
        name: "DESK",
        role: "Core Orchestrator",
        color: "#00ff9d",
        status: runningCount > 0 || st.ts ? "alive" : "down",
        metric: mode + " · " + runningCount + " on",
        task: openCount > 0 ? (openCount + " live position(s)") : "Coordinating 8-agent swarm",
        heartbeat: st.ts,
        activePulse: runningCount > 0,
        decisions: rows.slice(0, 8),
        slot: "orb-7",
      },
    ];
  }

  // ---------- Render Curved SVG Neural Spider Conduits ----------
  let lastAgents = [];
  let selectedAgentId = null;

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
      <filter id="nodeGlow" x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="2.8" result="b"/>
        <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>`;

    const paths = agents.map((ag, idx) => {
      const nodeEl = document.getElementById("agent-node-" + ag.id);
      if (!nodeEl) return "";
      const nr = nodeEl.getBoundingClientRect();
      const nx = nr.left - base.left + nr.width * 0.5;
      const ny = nr.top - base.top + nr.height * 0.5;

      // Subtle perpendicular curve offset for cyber-circuit elegance
      const dx = nx - cx;
      const dy = ny - cy;
      const mx = (cx + nx) * 0.5 - dy * 0.14;
      const my = (cy + ny) * 0.5 + dx * 0.14;
      const pid = "conduit-" + ag.id;
      const d = `M ${cx.toFixed(1)} ${cy.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${nx.toFixed(1)} ${ny.toFixed(1)}`;

      const isActive = ag.status === "alive" && ag.activePulse;
      const strokeOp = isActive ? "0.62" : "0.20";
      const sw = isActive ? "1.9" : "1.2";

      const pulseDot = isActive
        ? `<circle r="3.2" fill="#ffffff" filter="url(#nodeGlow)">
             <animateMotion dur="${(2.1 + (idx % 4) * 0.55).toFixed(2)}s" repeatCount="indefinite">
               <mpath href="#${pid}"/>
             </animateMotion>
           </circle>`
        : "";

      return `
        <path id="${pid}" d="${d}" fill="none" stroke="${ag.color}" stroke-width="${sw}" opacity="${strokeOp}" stroke-linecap="round" ${isActive ? 'filter="url(#nodeGlow)"' : ""} />
        ${pulseDot}
      `;
    }).join("");

    svg.innerHTML = defs + paths;
  }

  function renderOrbitalNodes(agents) {
    const host = document.getElementById("orbitalNodes");
    if (!host) return;
    host.innerHTML = agents.map((ag) => {
      const stCls = ag.status === "alive" ? "is-alive" : ag.status === "paused" || ag.status === "stale" ? "is-warn" : "is-down";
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
      const tag = classifyTag(r);
      return `
        <div class="dr-row">
          <span class="dr-time">${esc(fmtTime(r.ts))}</span>
          <span class="ts-pill ${tag.cls}">${esc(tag.label)}</span>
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

  // ---------- Surrounding Compact Rails & Bottom Deck ----------
  function renderLeftRail(evt) {
    const scanEl = document.getElementById("railScanner");
    const rankEl = document.getElementById("railRanks");
    const coins = getCoins(evt);

    if (scanEl) {
      if (!coins.length) {
        scanEl.innerHTML = '<div class="ck-empty">Scanning new pairs...</div>';
      } else {
        scanEl.innerHTML = coins.slice(0, 7).map((c) => {
          const chg = c.change_5m != null ? Number(c.change_5m) : c.h1_change_pct != null ? Number(c.h1_change_pct) : null;
          const chgStr = Number.isFinite(chg) ? fmtPct(chg) : (c.liquidity_usd != null ? fmtCompactUsd(c.liquidity_usd) : (c.has_position ? "OPEN" : "LIVE"));
          const chgCls = Number.isFinite(chg) ? (chg >= 0 ? "is-up" : "is-down") : "is-cyan";
          const tag = classifyTag(c);
          return `
            <button type="button" class="rail-coin" data-dest="${c.has_audit ? "audit" : "coin"}" data-mint="${esc(c.mint || "")}">
              <span class="rc-sym">$${esc(String(c.symbol || "?").slice(0, 9))}</span>
              <span class="ts-pill ${tag.cls}">${esc(tag.label)}</span>
              <span class="rc-val ${chgCls}">${esc(chgStr)}</span>
            </button>
          `;
        }).join("");
      }
    }

    if (rankEl) {
      if (!coins.length) {
        rankEl.innerHTML = '<div class="ck-empty">Awaiting ranked setups...</div>';
      } else {
        rankEl.innerHTML = coins.slice(0, 6).map((c, idx) => {
          const sc = Number.isFinite(Number(c.score)) ? Number(c.score) : (c.has_position ? 94 : c.has_audit ? 68 : Math.max(25, 72 - idx * 8));
          const w = Math.max(12, Math.min(100, sc));
          const lbl = Number.isFinite(Number(c.score)) ? ("S" + Math.round(sc)) : (c.liquidity_usd != null ? fmtCompactUsd(c.liquidity_usd) : "#" + (idx + 1));
          return `
            <button type="button" class="rank-row" data-dest="${c.has_audit ? "audit" : "coin"}" data-mint="${esc(c.mint || "")}">
              <span class="rk-sym">${esc(String(c.symbol || "?").slice(0, 8))}</span>
              <div class="rk-bar"><i style="width:${w.toFixed(0)}%"></i></div>
              <span class="rk-lbl">${esc(lbl)}</span>
            </button>
          `;
        }).join("");
      }
    }
  }

  function renderRightRail(evt) {
    const posEl = document.getElementById("railPositions");
    const feedEl = document.getElementById("railFeed");
    const st = (evt && evt.state) || {};
    const positions = Array.isArray(st.open_positions) ? st.open_positions : [];
    const rows = getActivityRows(evt);

    if (posEl) {
      if (!positions.length) {
        posEl.innerHTML = '<div class="pos-flat">Flat · Hunting top setups</div>';
      } else {
        posEl.innerHTML = positions.map((p) => `
          <button type="button" class="pos-item" data-dest="coin" data-mint="${esc(p.mint || "")}">
            <span class="pos-sym">$${esc(p.symbol || "POS")}</span>
            <span class="pos-meta">${esc(p.size_usd != null ? global.Screens.formatUsd(p.size_usd) : "OPEN")}</span>
          </button>
        `).join("");
      }
    }

    if (feedEl) {
      if (!rows.length) {
        feedEl.innerHTML = '<div class="ck-empty">Waiting for live events...</div>';
      } else {
        feedEl.innerHTML = rows.slice(0, 6).map((r) => {
          const tag = classifyTag(r);
          return `
            <button type="button" class="feed-item" data-dest="${r.kind === "rejected" ? "audit" : "coin"}" data-mint="${esc(r.mint || "")}">
              <span class="fi-time">${esc(fmtTime(r.ts).slice(0, 5))}</span>
              <span class="ts-pill ${tag.cls}">${esc(tag.label)}</span>
              <span class="fi-title">${esc(String(r.title || "").slice(0, 18))}</span>
              <span class="fi-val">${esc(String(r.value || "").slice(0, 10))}</span>
            </button>
          `;
        }).join("");
      }
    }
  }

  function renderBottomDeck(evt) {
    const ordEl = document.getElementById("deckOrders");
    const riskEl = document.getElementById("deckRisk");
    const st = (evt && evt.state) || {};
    const acct = (evt && evt.account) || {};
    const orders = getOrders(evt);
    const rows = getActivityRows(evt);

    if (ordEl) {
      const list = orders.length ? orders.slice(0, 5) : rows.filter((r) => ["BUY", "SELL"].includes(classifyTag(r).label)).slice(0, 5);
      if (!list.length) {
        ordEl.innerHTML = '<div class="ck-empty">No filled orders yet tonight</div>';
      } else {
        ordEl.innerHTML = list.map((o) => {
          const tag = classifyTag(o);
          return `
            <div class="ord-row">
              <span class="fi-time">${esc(fmtTime(o.ts).slice(0, 5))}</span>
              <span class="ts-pill ${tag.cls}">${esc(tag.label)}</span>
              <span class="fi-title">${esc(o.symbol || o.title || "Order")}</span>
              <span class="fi-val">${esc(o.value || (o.usd != null ? global.Screens.formatUsd(o.usd) : ""))}</span>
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
        const t = classifyTag(r).label;
        const v = String(r.value || "");
        if (t === "SELL" && v.startsWith("+")) wins++;
        if ((t === "SELL" || t === "KILL") && v.startsWith("-")) losses++;
      });
      const hw = document.getElementById("hudWins");
      const hl = document.getElementById("hudLosses");
      if (hw) hw.textContent = wins + "W";
      if (hl) hl.textContent = losses + "L";

      riskEl.innerHTML = `
        <div class="rg-grid">
          <div class="rg-pill"><span>TICKET</span><strong>$4–$5</strong></div>
          <div class="rg-pill is-risk"><span>STOP</span><strong>-25%</strong></div>
          <div class="rg-pill is-ok"><span>TRAIL</span><strong>20% @ 2x</strong></div>
          <div class="rg-pill is-risk"><span>NIGHT STOP</span><strong>-30%</strong></div>
          <div class="rg-pill"><span>CASH</span><strong>${esc(cashVal != null ? global.Screens.formatUsd(cashVal) : "—")}</strong></div>
          <div class="rg-pill"><span>OPEN</span><strong>${openN}</strong></div>
        </div>
      `;
    }
  }

  let fieldInst = null;
  let lastSig = "";

  function render(evt) {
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

    if (selectedAgentId) renderDrawer(selectedAgentId);

    const sig = String(st.ts || "") + "|" + coins.length + "|" + getActivityRows(evt).length;
    if (sig !== lastSig) {
      lastSig = sig;
      if (fieldInst) fieldInst.pulse();
    }

    requestAnimationFrame(() => drawSpiderConduits(lastAgents));
  }

  // Click delegation for agent nodes, drawer close, and coin links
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

  global.SwarmCockpit = { render };
})(window);
