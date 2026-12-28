// Surge Panel: One-tap Flush DNS Cache (with persistent last-flush timestamp)
// Maintained by Antigravity-Desktop in cansome5/shadowrokect

const STORE_KEY = "carson_last_dns_flush";

function httpAPI(method, path, body) {
  return new Promise((resolve, reject) => {
    $httpAPI(method, path, body, (result) => {
      if (result === undefined || result === null) reject(new Error("empty"));
      else resolve(result);
    });
  });
}

function nowTime() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function readLastFlush() {
  try {
    return typeof $persistentStore !== "undefined" ? $persistentStore.read(STORE_KEY) : null;
  } catch (_) {
    return null;
  }
}

function writeLastFlush(ts) {
  try {
    if (typeof $persistentStore !== "undefined") {
      $persistentStore.write(ts, STORE_KEY);
    }
  } catch (_) {}
}

(async () => {
  const isButton = typeof $trigger !== "undefined" && $trigger === "button";
  if (!isButton) {
    const last = readLastFlush();
    const content = last
      ? `上次清理：${last}\n点右上角立即清空DNS缓存`
      : "切地区后App仍认旧地区时\n点右上角立即清空DNS缓存";
    $done({
      title: "DNS缓存清理",
      content,
      icon: "arrow.triangle.2.circlepath.circle.fill",
      "icon-color": "#0A84FF",
    });
    return;
  }

  try {
    await httpAPI("POST", "/v1/dns/flush", {});
    const ts = nowTime();
    writeLastFlush(ts);
    $done({
      title: "DNS缓存已清空",
      content: `上次清理：${ts}\n重开目标App即可生效新解析`,
      icon: "checkmark.circle.fill",
      "icon-color": "#34C759",
    });
  } catch (err) {
    $done({
      title: "DNS清理失败",
      content: `${err && err.message ? err.message : String(err)}`,
      icon: "xmark.octagon.fill",
      "icon-color": "#FF3B30",
    });
  }
})();
