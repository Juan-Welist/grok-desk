(function (global) {
  const GREEN = "#00ffc6";
  const TONE_CLASS = {
    buy: "is-buy",
    profit: "is-profit",
    loss: "is-loss",
    stop: "is-stop",
    sell: "is-sell",
  };

  function reduced() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function parseTs(ts) {
    if (ts == null) return NaN;
    if (typeof ts === "number") return ts;
    const t = Date.parse(ts);
    return Number.isFinite(t) ? t : NaN;
  }

  function layoutMarks(marks, xOf, yOf, plot, rowH) {
    // Later marks move up a row when they would overlap.
    const placed = [];
    const boxed = [];
    for (const mark of marks) {
      const x = xOf(parseTs(mark.ts));
      const yLine = yOf(Number(mark.valueAt) || 0);
      if (!Number.isFinite(x)) continue;
      let row = 0;
      let w = Math.max(48, String(mark.label || "").length * 6.4 + 12);
      let left, top, tries = 0;
      do {
        const mid = x;
        left = mid - w / 2;
        top = yLine - 20 - row * rowH;
        // keep inside the plot horizontally a little
        if (left < plot.left) left = plot.left;
        if (left + w > plot.right) left = plot.right - w;
        const box = { left, right: left + w, top, bottom: top + 18 };
        const hit = boxed.some((b) => !(box.right < b.left || box.left > b.right || box.bottom < b.top || box.top > b.bottom));
        if (!hit) {
          boxed.push(box);
          placed.push({ mark, x: left + w / 2, y: top + 18, left, top });
          break;
        }
        row += 1;
        tries += 1;
      } while (tries < 6);
    }
    return placed;
  }

  class DeskChart {
    constructor(canvas, marksEl) {
      this.canvas = canvas;
      this.marksEl = marksEl;
      this.ctx = canvas.getContext("2d");
      this.points = [];
      this.marks = [];
      this.start = null;
      this._anim = null;
      this._from = null;
      this._to = null;
      this._raf = 0;
      this.resize();
      window.addEventListener("resize", () => this.resize());
    }

    resize() {
      const dpr = Math.max(1, window.devicePixelRatio || 1);
      const rect = this.canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.cssW = rect.width;
      this.cssH = rect.height;
      this.draw(1);
    }

    setData({ points, marks, start }, { animate = true } = {}) {
      const next = (points || []).map((p) => ({
        t: parseTs(p.ts),
        v: Number(p.value),
      })).filter((p) => Number.isFinite(p.t) && Number.isFinite(p.v));
      const prev = this.points;
      this.marks = marks || [];
      this.start = start == null || start === "" ? (next[0] ? next[0].v : null) : Number(start);

      const shouldAnim =
        animate &&
        !reduced() &&
        prev.length &&
        next.length &&
        next.length >= prev.length &&
        next[next.length - 1].t !== prev[prev.length - 1].t;

      if (shouldAnim) {
        this._from = prev;
        this._to = next;
        this._anim = { t0: performance.now(), dur: 250 };
        this._tick();
      } else {
        this.points = next;
        this._anim = null;
        this.draw(1);
      }
    }

    _tick() {
      if (this._raf) cancelAnimationFrame(this._raf);
      const step = (now) => {
        if (!this._anim) return;
        const p = Math.min(1, (now - this._anim.t0) / this._anim.dur);
        const ease = 1 - Math.pow(1 - p, 3);
        this.draw(ease);
        if (p < 1) this._raf = requestAnimationFrame(step);
        else {
          this.points = this._to;
          this._anim = null;
          this.draw(1);
        }
      };
      this._raf = requestAnimationFrame(step);
    }

    _currentPoints(progress) {
      if (!this._anim) return this.points;
      const from = this._from;
      const to = this._to;
      if (!to.length) return [];
      if (progress >= 1) return to;
      const last = to[to.length - 1];
      const prevLast = from[from.length - 1] || to[to.length - 2] || last;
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
        this._renderMarks([], { left: 16, right: w - 16, top: 36, bottom: h - 16, width: w });
        return;
      }

      const padL = 16;
      const padR = 16;
      const padT = 36;
      const padB = 18;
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
      }
      const minT = pts[0].t;
      const maxT = pts[pts.length - 1].t === pts[0].t ? pts[0].t + 1 : pts[pts.length - 1].t;

      const xOf = (t) => plot.left + ((t - minT) / (maxT - minT)) * (plot.right - plot.left);
      const yOf = (v) => plot.bottom - ((v - minV) / (maxV - minV)) * (plot.bottom - plot.top);

      ctx.beginPath();
      pts.forEach((p, i) => {
        const x = xOf(p.t);
        const y = yOf(p.v);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });

      // Subtle cyber telemetry gridlines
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

      // Neon area fill under equity curve
      const last = pts[pts.length - 1];
      const first = pts[0];
      ctx.save();
      ctx.lineTo(xOf(last.t), plot.bottom);
      ctx.lineTo(xOf(first.t), plot.bottom);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, plot.top, 0, plot.bottom);
      grad.addColorStop(0, "rgba(0, 255, 198, 0.30)");
      grad.addColorStop(0.55, "rgba(34, 211, 238, 0.08)");
      grad.addColorStop(1, "rgba(0, 255, 198, 0)");
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();

      // Glowing neon stroke
      ctx.save();
      ctx.beginPath();
      pts.forEach((p, i) => {
        const x = xOf(p.t);
        const y = yOf(p.v);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = GREEN;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.shadowColor = "rgba(0, 255, 198, 0.65)";
      ctx.shadowBlur = 12;
      ctx.stroke();
      ctx.restore();

      // Glowing live endpoint beacon
      const ex = xOf(last.t);
      const ey = yOf(last.v);
      ctx.save();
      ctx.beginPath();
      ctx.arc(ex, ey, 8, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0, 255, 198, 0.20)";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex, ey, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = "#00ffc6";
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.restore();

      // Dashed start line last so it stays visible on a flat tape.
      if (Number.isFinite(this.start)) {
        const y = yOf(this.start);
        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([3.5, 5]);
        ctx.strokeStyle = "rgba(235, 235, 245, 0.55)";
        ctx.lineWidth = 1;
        ctx.moveTo(8, y);
        ctx.lineTo(w - 8, y);
        ctx.stroke();
        ctx.restore();
      }

      // Marks sit on the line at their timestamp; value used for y if present
      const valueAt = (t) => {
        if (!pts.length) return this.start;
        if (t <= pts[0].t) return pts[0].v;
        for (let i = 1; i < pts.length; i++) {
          if (t <= pts[i].t) {
            const a = pts[i - 1];
            const b = pts[i];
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
        a.style.left = item.x + "px";
        a.style.top = item.top + "px";
        this.marksEl.appendChild(a);
      }
    }
  }

  global.DeskChart = DeskChart;

  class DeskCandles {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.candles = [];
      this.exit = null;
      this.resize();
    }

    resize() {
      if (!this.canvas) return;
      const dpr = Math.max(1, window.devicePixelRatio || 1);
      const rect = this.canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.cssW = rect.width;
      this.cssH = rect.height;
      this.draw();
    }

    setData({ candles, exit }) {
      this.candles = (candles || []).map((c) => ({
        t: Date.parse(c.ts),
        o: Number(c.open ?? c.price ?? c.close),
        h: Number(c.high ?? c.price ?? c.close),
        l: Number(c.low ?? c.price ?? c.close),
        c: Number(c.close ?? c.price),
      })).filter((c) => Number.isFinite(c.t) && Number.isFinite(c.c));
      this.exit = exit == null || exit === "" ? null : Number(exit);
      this.resize();
    }

    draw() {
      const ctx = this.ctx;
      const w = this.cssW || 0;
      const h = this.cssH || 0;
      if (!w || !h) return;
      ctx.clearRect(0, 0, w, h);
      const padL = 16, padR = 16, padT = 12, padB = 16;
      const rows = this.candles;
      if (!rows.length) return;
      let minV = Math.min(...rows.map((r) => Math.min(r.l, r.c)));
      let maxV = Math.max(...rows.map((r) => Math.max(r.h, r.c)));
      if (Number.isFinite(this.exit)) {
        minV = Math.min(minV, this.exit);
        maxV = Math.max(maxV, this.exit);
      }
      if (minV === maxV) {
        const pad = Math.max(Math.abs(minV) * 0.02, minV * 0.0001 || 0.0000001);
        minV -= pad;
        maxV += pad;
      }
      const yOf = (v) => padT + (1 - (v - minV) / (maxV - minV)) * (h - padT - padB);
      const n = rows.length;
      const span = w - padL - padR;
      const slot = n <= 3 ? Math.min(28, span / 6) : span / Math.max(n, 1);
      const cw = Math.max(3, Math.min(10, slot * 0.6));
      const origin = n <= 3 ? (w / 2) - (slot * n) / 2 : padL;

      if (Number.isFinite(this.exit)) {
        const y = yOf(this.exit);
        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([4, 5]);
        ctx.strokeStyle = "#ff9f0a";
        ctx.lineWidth = 1;
        ctx.moveTo(padL, y);
        ctx.lineTo(w - padR, y);
        ctx.stroke();
        ctx.restore();
      }

      rows.forEach((r, i) => {
        const x = origin + slot * i + slot / 2;
        const up = r.c >= r.o;
        ctx.strokeStyle = up ? "#00d35a" : "#ff453a";
        ctx.fillStyle = ctx.strokeStyle;
        ctx.beginPath();
        ctx.moveTo(x, yOf(r.h));
        ctx.lineTo(x, yOf(r.l));
        ctx.lineWidth = 1;
        ctx.stroke();
        const top = yOf(Math.max(r.o, r.c));
        const bot = yOf(Math.min(r.o, r.c));
        const bh = Math.max(1, bot - top);
        ctx.fillRect(x - cw / 2, top, cw, bh);
      });
    }
  }

  global.DeskCandles = DeskCandles;
})(window);
