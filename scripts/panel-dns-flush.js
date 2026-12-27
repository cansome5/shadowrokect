// Surge Panel: One-tap Flush DNS Cache
// Maintained by Antigravity-Desktop in cansome5/shadowrokect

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
  return [d.getHours(), d.getMinutes(), d.getSeconds()]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}

(async () => {
  const isButton = typeof $trigger !== "undefined" && $trigger === "button";
  if (!isButton) {
    $done({
      title: "DNS 缓存清理",
      content: "切地区后 App 仍认旧地区时\n点右上角刷新 → 立即清空 Surge DNS 缓存",
      icon: "arrow.triangle.2.circlepath.circle.fill",
      "icon-color": "#0A84FF",
    });
    return;
  }

  try {
    await httpAPI("POST", "/v1/dns/flush", {});
    $done({
      title: "DNS 缓存已清空",
      content: `上次清理：${nowTime()}\n重开目标 App 即可生效新地区解析`,
      icon: "checkmark.circle.fill",
      "icon-color": "#34C759",
    });
  } catch (err) {
    $done({
      title: "DNS 清理失败",
      content: `${err && err.message ? err.message : String(err)}`,
      icon: "xmark.octagon.fill",
      "icon-color": "#FF3B30",
    });
  }
})();
