/* Shared live-data helpers. Missing values stay missing — never coerced to 0. */
(function (global) {
  const FRESH_S = 30;
  const STALE_S = 120;
  const FEED_RECENT_S = 120;

  function parseTs(ts) {
    if (ts == null || ts === "") return null;
    if (typeof ts === "number") {
      const ms = ts < 1e12 ? ts * 1000 : ts;
      return Number.isFinite(ms) ? ms : null;
    }
    const t = Date.parse(ts);
    return Number.isFinite(t) ? t : null;
  }

  function ageSec(ts, now) {
    const t = parseTs(ts);
    if (t == null) return null;
    return Math.max(0, ((now == null ? Date.now() : now) - t) / 1000);
  }

  function num(n) {
    if (n == null || n === "") return null;
    const v = Number(n);
    return Number.isFinite(v) ? v : null;
  }

  function dash(v) {
    return v == null || v === "" ? "—" : String(v);
  }

  function fmtAge(ts) {
    const s = ageSec(ts);
    if (s == null) return "—";
    const r = Math.round(s);
    if (r < 60) return r + "s ago";
    if (r < 3600) return Math.floor(r / 60) + "m ago";
    return Math.floor(r / 3600) + "h ago";
  }

  function deskFreshness(state, fetchedAt) {
    const stamp = (state && (state.updated_at || state.ts)) || null;
    const age = ageSec(stamp);
    if (age == null && !fetchedAt) {
      return { level: "offline", age: null, label: "OFFLINE", stamp: null };
    }
    const useAge = age != null ? age : (fetchedAt ? Math.max(0, (Date.now() - fetchedAt.getTime()) / 1000) : null);
    if (useAge == null) return { level: "offline", age: null, label: "OFFLINE", stamp };
    if (useAge < FRESH_S) return { level: "fresh", age: useAge, label: "LIVE", stamp };
    if (useAge <= STALE_S) return { level: "aging", age: useAge, label: "LIVE", stamp };
    return { level: "stale", age: useAge, label: "STALE", stamp };
  }

  function findStateBot(state, key) {
    const list = (state && state.bots) || [];
    const want = String(key || "").toLowerCase();
    return list.find((b) => String(b.key || b.name || "").toLowerCase() === want) || null;
  }

  function findBotsBot(bots, key) {
    const list = (bots && bots.bots) || [];
    const want = String(key || "").toLowerCase();
    return list.find((b) => String(b.key || b.name || "").toLowerCase() === want) || null;
  }

  function queueDepth(state, key) {
    const q = state && state.queues;
    if (!q || typeof q !== "object") return null;
    if (key === "risk") return num(q.risk_events ?? q.risk);
    if (key === "scanner") return num(q.scanner);
    return num(q[key]);
  }

  function laneMatches(state, key) {
    const bot = state && state.lane && state.lane.bot;
    if (!bot) return false;
    return String(bot).toLowerCase() === String(key).toLowerCase();
  }

  function feedHead(botsBot) {
    const feed = botsBot && Array.isArray(botsBot.feed) ? botsBot.feed : [];
    return feed[0] || null;
  }

  function agentStatus(opts) {
    const heartbeat = opts && opts.heartbeat;
    const alive = opts && opts.alive;
    const age = ageSec(heartbeat);
    if (age == null) {
      return { status: "OFFLINE", age: null, fresh: false, busy: false };
    }
    if (alive === false && age >= STALE_S) {
      return { status: "OFFLINE", age, fresh: false, busy: false };
    }
    if (age >= STALE_S) {
      return { status: "STALE", age, fresh: false, busy: false };
    }
    const busy = !!(opts.busy);
    return { status: busy ? "BUSY" : "IDLE", age, fresh: true, busy };
  }

  function agentBusy(state, key, botsBot) {
    const q = queueDepth(state, key);
    if (q != null && q > 0) return true;
    if (laneMatches(state, key)) return true;
    const head = feedHead(botsBot);
    const feedAge = head ? ageSec(head.ts) : null;
    if (feedAge != null && feedAge < FEED_RECENT_S) return true;
    return false;
  }

  function settingValue(settings, keys) {
    const groups = (settings && settings.groups) || [];
    const want = (keys || []).map((k) => String(k).toLowerCase());
    for (const g of groups) {
      for (const item of g.settings || []) {
        const key = String(item.key || "").toLowerCase();
        if (want.indexOf(key) !== -1 && item.value != null && item.value !== "") return item.value;
      }
    }
    return null;
  }

  function applyFreshness(root, freshness) {
    const scope = root || document;
    const level = (freshness && freshness.level) || "offline";
    const label = (freshness && freshness.label) || "OFFLINE";
    scope.querySelectorAll("[data-fresh]").forEach((el) => {
      el.classList.remove("is-fresh", "is-aging", "is-stale", "is-offline");
      el.classList.add("is-" + level);
      const lab = el.querySelector(".live-tag-label");
      if (lab) lab.textContent = label === "LIVE" ? (el.getAttribute("data-fresh-label") || "LIVE") : label;
    });
    const beacon = document.getElementById("hudModeBeacon");
    if (beacon) {
      beacon.classList.remove("is-fresh", "is-aging", "is-stale", "is-offline", "is-live");
      beacon.classList.add("is-" + level);
    }
  }

  global.DeskTruth = {
    FRESH_S, STALE_S, FEED_RECENT_S,
    parseTs, ageSec, num, dash, fmtAge,
    deskFreshness, findStateBot, findBotsBot, queueDepth, laneMatches,
    feedHead, agentStatus, agentBusy, settingValue, applyFreshness,
  };
})(window);
