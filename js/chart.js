/* Equity chart (v8): smooth live animation, neon cyber-emerald curve, interactive hover crosshair & tooltip. */
(function (global) {
  const GREEN = "#00ff9d";
  const CYAN = "#22d3ee";
  const TONE_CLASS = {
    buy: "is-buy",
    sell: "is-sell",
    stop: "is-stop",
    tp: "is-tp",
  };

  function reduced() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function parseTs(ts) {
    if (typeof ts === "number") return ts < 1e12 ? ts * 1000 : ts;
    const t = Date.parse(ts);
    return Number.isFinite(t) ? t : NaN;
  }

  function fmtTooltipTime(ms) {
    if (!Number.isFinite(ms)) return "";
    try {
      return new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Rome",
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(new Date(ms));
    } catch (_) {
      return new Date(ms).toTimeString().slice(0, 5);
    }
  }

  function fmtUsd(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return "—";
    return (n < 0 ? "-$" : "$") + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function layoutMarks(marks, xOf, yOf, plot, minGap) {
    const out = [];
    const sorted = [...marks].sort((a, b) => parseTs(a.ts) - parseTs(b.ts));
    for (const m of sorted) {
      const t = parseTs(m.ts);
      if (!Number.isFinite(t)) continue;
      const x = Math.max(plot.left + 12, Math.min(plot.right - 12, xOf(t)));
      const y = yOf(Number.isFinite(Number(m.value)) ? Number(m.value) : m.valueAt);
      let top = Math.max(6, y - 28);
      for (const prev of out) {
        if (Math.abs(prev.x - x) < 54 && Math.abs(prev.top - top) < minGap) {
          top = Math.max(4, prev.top - minGap);
        }
      }
      out.push({ mark: m, x, y, top });
    }
    return out;
  }

  class DeskChart {
    constructor(canvas, marksEl) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.marksEl = marksEl;
      this.points = [];
      this.prevPoints = [];
      this.marks = [];
      this.start = null;
      this.animStart = 0;
      this.animDur = 280;
      this.raf = 0;
      this.hoverIdx = -1;
      this._layout = null;

      // Create floating tooltip inside chartWrap
      this.wrap = canvas.parentElement;
      this.tip = document.createElement("div");
      this.tip.className = "chart-tooltip";
      this.tip.hidden = true;
      if (this.wrap) this.wrap.appendChild(this.tip);

      this._bindPointer();
      this.resize();
      window.addEventListener("resize", () => this.resize());
      if (typeof ResizeObserver !== "undefined" && this.wrap) {
        this._ro = new ResizeObserver(() => this.resize());
        this._ro.observe(this.wrap);
      }
    }

    _bindPointer() {
      const onMove = (clientX) => {
        if (!this._layout || !this.points.length) return;
        const rect = this.canvas.getBoundingClientRect();
        const relX = clientX - rect.left;
        const { xOf } = this._layout;
        let best = 0;
        let bestDist = Infinity;
        for (let i = 0; i < this.points.length; i++) {
          const d = Math.abs(xOf(this.points[i].t) - relX);
          if (d < bestDist) {
            bestDist = d;
            best = i;
          }
        }
        if (this.hoverIdx !== best) {
          this.hoverIdx = best;
          this.draw(1);
        }
        this._positionTooltip(best);
      };

      const onLeave = () => {
        if (this.hoverIdx !== -1) {
          this.hoverIdx = -1;
          this.tip.hidden = true;
          this.draw(1);
        }
      };

      this.canvas.addEventListener("pointermove", (e) => onMove(e.clientX));
      this.canvas.addEventListener("pointerdown", (e) => onMove(e.clientX));
      this.canvas.addEventListener("pointerleave", onLeave);
      this.canvas.addEventListener("pointercancel", onLeave);
    }

    _positionTooltip(idx) {
      if (!this._layout || !this.points[idx]) {
        this.tip.hidden = true;
        return;
      }
      const pt = this.points[idx];
      const { xOf, yOf, plot } = this._layout;
      const x = xOf(pt.t);
      const y = yOf(pt.v);
      this.tip.innerHTML = `<span class="ct-val">${fmtUsd(pt.v)}</span><span class="ct-ts">${fmtTooltipTime(pt.t)}</span>`;
      this.tip.hidden = false;
      const tw = this.tip.offsetWidth || 104;
      const left = Math.max(8, Math.min(plot.width - tw - 8, x - tw / 2));
      const top = Math.max(6, y - 46);
      this.tip.style.left = left.toFixed(0) + "px";
      this.tip.style.top = top.toFixed(0) + "px";
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(200, rect.width || 320);
      const h = Math.max(150, rect.height || 190);
      this.cssW = w;
      this.cssH = h;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.draw(1);
    }

    setData({ points, marks, start }, { animate = true } = {}) {
      const clean = (points || [])
        .map((p) => ({
          t: parseTs(Array.isArray(p) ? p[0] : (p.ts ?? p.t)),
          v: Number(Array.isArray(p) ? p[1] : (p.v ?? p.value ?? p.equity)),
        }))
        .filter((p) => Number.isFinite(p.t) && Number.isFinite(p.v))
        .sort((a, b) => a.t - b.t);

      this.prevPoints = this.points.slice();
      this.points = clean;
      this.marks = marks || [];
      this.start = Number.isFinite(Number(start)) ? Number(start) : (clean[0] ? clean[0].v : null);
      this.hoverIdx = -1;
      if (this.tip) this.tip.hidden = true;

      if (this.raf) cancelAnimationFrame(this.raf);
      if (!animate || reduced() || !this.prevPoints.length || !clean.length) {
        this.draw(1);
        return;
      }
      this.animStart = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - this.animStart) / this.animDur);
        const ease = 1 - Math.pow(1 - p, 3);
        this.draw(ease);
        if (p < 1) this.raf = requestAnimationFrame(step);
      };
      this.raf = requestAnimationFrame(step);
    }

    _currentPoints(progress) {
      if (progress >= 1 || !this.prevPoints.length || !this.points.length) return this.points;
      const to = this.points;
      const prevLast = this.prevPoints[this.prevPoints.length - 1];
      const last = to[to.length - 1];
      if (!prevLast || !last) return to;
      const mixed = {
        t: prevLast.t + (last.t - prevLast.t) * progress,
        v: prevLast.v + (last.v - prevLast.v) * progress,
      };
      return to.slice(0, -1).concat(mixed);
    }

    draw(progress) {
      const ctx = this.ctx;
      const w = this.cssW || this.canvas.getBoundingClientRect().width;
      const h = this.cssH || this.canvas.getBoundingClientRect().height;
      if (!w || !h) return;
      ctx.clearRect(0, 0, w, h);

      const pts = this._currentPoints(progress == null ? 1 : progress);
      if (pts.length < 1) {
        this._layout = null;
        this._renderMarks([], { left: 12, right: w - 12, top: 24, bottom: h - 16, width: w });
        return;
      }

      const padL = 12, padR = 12, padT = 26, padB = 16;
      const plot = { left: padL, right: w - padR, top: padT, bottom: h - padB, width: w, height: h };

      let minV = Math.min(...pts.map((p) => p.v));
      let maxV = Math.max(...pts.map((p) => p.v));
      if (Number.isFinite(this.start)) {
        minV = Math.min(minV, this.start);
        maxV = Math.max(maxV, this.start);
      }
      if (minV === maxV) {
        const pad = Math.max(0.25, Math.abs(minV) * 0.02);
        minV -= pad;
        maxV += pad;
      } else {
        const span = maxV - minV;
        const pad = Math.max(span * 0.10, 0.25);
        minV -= pad;
        maxV += pad;
      }
      const minT = pts[0].t;
      const maxT = pts[pts.length - 1].t === pts[0].t ? pts[0].t + 1 : pts[pts.length - 1].t;

      const xOf = (t) => plot.left + ((t - minT) / (maxT - minT)) * (plot.right - plot.left);
      const yOf = (v) => plot.bottom - ((v - minV) / (maxV - minV)) * (plot.bottom - plot.top);
      this._layout = { xOf, yOf, plot };

      // Subtle telemetry horizontal gridlines
      ctx.save();
      ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
      ctx.lineWidth = 1;
      for (let g = 1; g <= 3; g++) {
        const gy = Math.round(plot.top + ((plot.bottom - plot.top) * g) / 4) + 0.5;
        ctx.beginPath();
        ctx.moveTo(plot.left, gy);
        ctx.lineTo(plot.right, gy);
        ctx.stroke();
      }
      ctx.restore();

      const last = pts[pts.length - 1];
      const first = pts[0];
      const isUp = !Number.isFinite(this.start) || last.v >= this.start;
      const strokeCol = isUp ? GREEN : "#ff4d6d";

      // Area fill
      ctx.save();
      ctx.beginPath();
      pts.forEach((p, i) => {
        const x = xOf(p.t), y = yOf(p.v);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.lineTo(xOf(last.t), plot.bottom);
      ctx.lineTo(xOf(first.t), plot.bottom);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, plot.top, 0, plot.bottom);
      if (isUp) {
        grad.addColorStop(0, "rgba(0, 255, 157, 0.30)");
        grad.addColorStop(0.55, "rgba(34, 211, 238, 0.08)");
        grad.addColorStop(1, "rgba(0, 255, 157, 0)");
      } else {
        grad.addColorStop(0, "rgba(255, 77, 109, 0.28)");
        grad.addColorStop(1, "rgba(255, 77, 109, 0)");
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();

      // Glowing equity curve
      ctx.save();
      ctx.beginPath();
      pts.forEach((p, i) => {
        const x = xOf(p.t), y = yOf(p.v);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.shadowColor = isUp ? "rgba(0, 255, 157, 0.65)" : "rgba(255, 77, 109, 0.60)";
      ctx.shadowBlur = 12;
      ctx.stroke();
      ctx.restore();

      // Dashed start reference line
      if (Number.isFinite(this.start)) {
        const sy = yOf(this.start);
        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([3.5, 5]);
        ctx.strokeStyle = "rgba(168, 197, 228, 0.40)";
        ctx.lineWidth = 1;
        ctx.moveTo(plot.left, sy);
        ctx.lineTo(plot.right, sy);
        ctx.stroke();
        ctx.restore();
      }

      // Live endpoint beacon
      const ex = xOf(last.t), ey = yOf(last.v);
      ctx.save();
      ctx.beginPath();
      ctx.arc(ex, ey, 8, 0, Math.PI * 2);
      ctx.fillStyle = isUp ? "rgba(0, 255, 157, 0.20)" : "rgba(255, 77, 109, 0.20)";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex, ey, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = strokeCol;
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.restore();

      // Interactive hover crosshair & active point dot
      if (this.hoverIdx >= 0 && this.points[this.hoverIdx]) {
        const hp = this.points[this.hoverIdx];
        const hx = xOf(hp.t), hy = yOf(hp.v);
        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = "rgba(34, 211, 238, 0.65)";
        ctx.lineWidth = 1.2;
        ctx.moveTo(hx, plot.top);
        ctx.lineTo(hx, plot.bottom);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = "#04070d";
        ctx.strokeStyle = CYAN;
        ctx.lineWidth = 2.4;
        ctx.shadowColor = CYAN;
        ctx.shadowBlur = 10;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      const valueAt = (t) => {
        if (!pts.length) return this.start;
        if (t <= pts[0].t) return pts[0].v;
        for (let i = 1; i < pts.length; i++) {
          if (t <= pts[i].t) {
            const a = pts[i - 1], b = pts[i];
            const p = (t - a.t) / Math.max(1, b.t - a.t);
            return a.v + (b.v - a.v) * p;
          }
        }
        return pts[pts.length - 1].v;
      };

      const prepared = this.marks
        .map((m) => ({ ...m, valueAt: valueAt(parseTs(m.ts)) }))
        .filter((m) => Number.isFinite(parseTs(m.ts)));
      const placed = layoutMarks(prepared, xOf, yOf, plot, 18);
      this._renderMarks(placed, plot);
    }

    _renderMarks(placed, plot) {
      if (!this.marksEl) return;
      this.marksEl.textContent = "";
      for (const item of placed) {
        const a = document.createElement(item.mark.url ? "a" : "span");
        a.className = "chart-mark " + (TONE_CLASS[item.mark.tone] || "is-sell");
        a.textContent = item.mark.label || "";
        if (item.mark.url) {
          a.href = item.mark.url;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
        }
        a.style.left = Math.max(32, Math.min(plot.width - 32, item.x)) + "px";
        a.style.top = item.top + "px";
        this.marksEl.appendChild(a);
      }
    }
  }

  global.DeskChart = DeskChart;
})(window);
