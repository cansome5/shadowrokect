// Surge Panel: Subscription Traffic & Expiry Info
// Fetches over DIRECT first (many providers return 403 on proxy IPs), falls back to default policy.
// Pass subscription URL via [Script] argument="title=WgetCloud&url=<ENCODED_OR_RAW_URL>"
// Maintained by Antigravity-Desktop in cansome5/shadowrokect

function parseArgs(argStr) {
  const out = {};
  if (!argStr) return out;
  for (const part of String(argStr).split("&")) {
    const idx = part.indexOf("=");
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      try {
        out[k] = decodeURIComponent(v);
      } catch (_) {
        out[k] = v;
      }
    }
  }
  return out;
}

function fmtBytes(n) {
  if (!n || n <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let val = n;
  while (val >= 1024 && i < units.length - 1) {
    val /= 1024;
    i++;
  }
  return `${val.toFixed(val >= 100 ? 0 : val >= 10 ? 1 : 2)} ${units[i]}`;
}

function fmtDate(ts) {
  if (!ts) return "长期/未知";
  const d = new Date(ts * 1000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const daysLeft = Math.ceil((ts * 1000 - Date.now()) / 86400000);
  return `${y}-${m}-${day}（剩 ${daysLeft} 天）`;
}

function parseUserInfo(header) {
  const info = {};
  for (const pair of String(header).split(";")) {
    const [k, v] = pair.split("=").map((s) => (s || "").trim());
    if (k && v) info[k.toLowerCase()] = Number(v);
  }
  return info;
}

function fetchUserInfo(url, policy) {
  return new Promise((resolve, reject) => {
    const opts = {
      url,
      timeout: 8,
      headers: { "User-Agent": "Surge/2600" },
    };
    if (policy) opts.policy = policy;
    $httpClient.get(opts, (err, resp) => {
      if (err) return reject(err);
      const h = (resp && resp.headers) || {};
      const key = Object.keys(h).find(
        (k) => k.toLowerCase() === "subscription-userinfo"
      );
      resolve({ status: resp ? resp.status : 0, sui: key ? h[key] : "" });
    });
  });
}

(async () => {
  const args = parseArgs(typeof $argument !== "undefined" ? $argument : "");
  const title = args.title || "机场订阅流量";
  const url = args.url || "";

  if (!url || url.includes("填入")) {
    $done({
      title,
      content: "尚未配置有效订阅链接\n请在 Surge 本机配置 SubInfoPanel 的 argument 中填入最新链接",
      icon: "antenna.radiowaves.left.and.right",
      "icon-color": "#8E8E93",
    });
    return;
  }

  try {
    let res = await fetchUserInfo(url, "DIRECT");
    if (!res.sui) {
      res = await fetchUserInfo(url, "");
    }
    if (!res.sui) {
      throw new Error(`HTTP ${res.status}（未返回 subscription-userinfo）`);
    }
    const info = parseUserInfo(res.sui);
    const used = (info.upload || 0) + (info.download || 0);
    const total = info.total || 0;
    const left = Math.max(0, total - used);
    const pct = total > 0 ? ((used / total) * 100).toFixed(1) : "0.0";
    const pctNum = Number(pct);
    const color = pctNum >= 85 ? "#FF3B30" : pctNum >= 65 ? "#FF9500" : "#34C759";

    $done({
      title: `${title} · 剩 ${fmtBytes(left)}`,
      content: `已用：${fmtBytes(used)} / ${fmtBytes(total)}（${pct}%）\n到期：${fmtDate(info.expire)}`,
      icon: "speedometer",
      "icon-color": color,
    });
  } catch (err) {
    $done({
      title: `${title} · 读取失败`,
      content: `${err && err.message ? err.message : String(err)}\n如报 403 请检查是否走了代理节点`,
      icon: "exclamationmark.triangle.fill",
      "icon-color": "#FF9500",
    });
  }
})();
