// Surge Home Panel: 3-state mutually exclusive Proxy Mode card
// Supports: Rule (规则分流) / Global Lock (全局锁单IP 保留Tailscale) / Direct (直连模式 保留Tailscale)
// Maintained by Antigravity-Desktop in cansome5/shadowrokect

const GLOBAL_EXACT = "全局锁单IP (保留Tailscale)";
const GLOBAL_FALLBACK = ["全局锁单IP", "Global-Lock"];
const DIRECT_EXACT = "直连模式 (保留Tailscale)";
const DIRECT_FALLBACK = ["直连模式", "Direct-Mode"];
const GROUP_NAME = "Global IP";

function httpAPI(method, path, body) {
  return new Promise((resolve, reject) => {
    $httpAPI(method, path, body, (result) => {
      if (result === undefined || result === null) {
        reject(new Error("empty response"));
      } else {
        resolve(result);
      }
    });
  });
}

function findModuleName(available, exact, fallbacks) {
  if (!Array.isArray(available)) return null;
  if (available.includes(exact)) return exact;
  return available.find((name) => fallbacks.some((k) => name.includes(k))) || null;
}

async function getGroupSelection(groupName) {
  try {
    const res = await httpAPI(
      "GET",
      `/v1/policy_groups/select?group_name=${encodeURIComponent(groupName)}`,
      null
    );
    return res && res.policy ? String(res.policy) : "";
  } catch (_) {
    return "";
  }
}

async function resolveGlobalPolicy() {
  const first = await getGroupSelection(GROUP_NAME);
  if (!first) return GROUP_NAME;
  let current = first;
  for (let i = 0; i < 3; i++) {
    const next = await getGroupSelection(current);
    if (!next || next === current) break;
    current = next;
  }
  return current !== first ? `${first} → ${current}` : first;
}

async function getOutboundMode() {
  try {
    const res = await httpAPI("GET", "/v1/outbound", null);
    return res && res.mode ? String(res.mode).toLowerCase() : "rule";
  } catch (_) {
    return "rule";
  }
}

(async () => {
  try {
    const [modData, outboundMode] = await Promise.all([
      httpAPI("GET", "/v1/modules", null),
      getOutboundMode(),
    ]);
    const available = modData.available || [];
    const enabled = modData.enabled || [];
    const globalMod = findModuleName(available, GLOBAL_EXACT, GLOBAL_FALLBACK);
    const directMod = findModuleName(available, DIRECT_EXACT, DIRECT_FALLBACK);

    if (!globalMod && !directMod) {
      $done({
        title: "代理模式",
        content: "未检测到全局/直连模块\n请先安装对应 .sgmodule",
        icon: "exclamationmark.triangle.fill",
        "icon-color": "#FF9500",
      });
      return;
    }

    let isGlobal = Boolean(globalMod && enabled.includes(globalMod));
    let isDirect = Boolean(
      (directMod && enabled.includes(directMod)) || outboundMode === "direct"
    );
    const isButton = typeof $trigger !== "undefined" && $trigger === "button";

    if (isButton) {
      if (isGlobal || isDirect) {
        // Restore Rule mode & disable both modules
        await httpAPI("POST", "/v1/outbound", { mode: "rule" });
        const patch = {};
        if (globalMod) patch[globalMod] = false;
        if (directMod) patch[directMod] = false;
        if (Object.keys(patch).length > 0) {
          await httpAPI("POST", "/v1/modules", patch);
        }
        isGlobal = false;
        isDirect = false;
      } else if (globalMod) {
        // Switch from Rule -> Global Lock (ensure Direct off)
        await httpAPI("POST", "/v1/outbound", { mode: "rule" });
        const patch = { [globalMod]: true };
        if (directMod) patch[directMod] = false;
        await httpAPI("POST", "/v1/modules", patch);
        isGlobal = true;
        isDirect = false;
      }
    }

    if (isGlobal) {
      const displayPolicy = await resolveGlobalPolicy();
      $done({
        title: "代理模式 · 全局锁单 IP",
        content: `当前出口：${displayPolicy}\n已保留 Tailscale · 点右上角恢复规则`,
        icon: "lock.shield.fill",
        "icon-color": "#FF9500",
      });
    } else if (isDirect) {
      $done({
        title: "代理模式 · 全流量直连",
        content: "已保留 Tailscale\n点右上角 → 恢复规则分流",
        icon: "arrow.triangle.turn.up.right.circle.fill",
        "icon-color": "#007AFF",
      });
    } else {
      const displayPolicy = await resolveGlobalPolicy();
      $done({
        title: "代理模式 · 规则分流",
        content: `预设全局：${displayPolicy}\n点右上角 → 一键锁定全局`,
        icon: "lock.open.fill",
        "icon-color": "#34C759",
      });
    }
  } catch (err) {
    $done({
      title: "代理模式",
      content: `状态读取失败：${err && err.message ? err.message : String(err)}`,
      icon: "xmark.octagon.fill",
      "icon-color": "#FF3B30",
    });
  }
})();
