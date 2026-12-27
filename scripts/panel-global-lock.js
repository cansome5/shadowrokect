// Surge Home Panel: One-tap toggle for "全局锁单IP (保留Tailscale)" module
// Auto-resolves chosen Global IP policy & concrete node
// Maintained by Antigravity-Desktop in cansome5/shadowrokect

const EXACT_NAME = "全局锁单IP (保留Tailscale)";
const FALLBACK_KEYS = ["全局锁单IP", "Global-Lock"];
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

function findModuleName(available) {
  if (!Array.isArray(available)) return null;
  if (available.includes(EXACT_NAME)) return EXACT_NAME;
  return (
    available.find((name) =>
      FALLBACK_KEYS.some((k) => name.includes(k))
    ) || null
  );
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
  // Follow nested select groups (e.g. Selected IP -> Default Route -> 新加坡节点)
  let current = first;
  for (let i = 0; i < 3; i++) {
    const next = await getGroupSelection(current);
    if (!next || next === current) break;
    current = next;
  }
  return current !== first ? `${first} → ${current}` : first;
}

(async () => {
  try {
    const modData = await httpAPI("GET", "/v1/modules", null);
    const available = modData.available || [];
    const enabled = modData.enabled || [];
    const target = findModuleName(available);

    if (!target) {
      $done({
        title: "全局锁单 IP",
        content: "未检测到模块，请先安装\nGlobal-Lock-Keep-Tailscale.sgmodule",
        icon: "exclamationmark.triangle.fill",
        "icon-color": "#FF9500",
      });
      return;
    }

    let isOn = enabled.includes(target);
    const isButton = typeof $trigger !== "undefined" && $trigger === "button";

    if (isButton) {
      const nextState = !isOn;
      await httpAPI("POST", "/v1/modules", { [target]: nextState });
      isOn = nextState;
    }

    const displayPolicy = await resolveGlobalPolicy();

    if (isOn) {
      $done({
        title: "全局锁单 IP · 已开启",
        content: `当前出口：${displayPolicy}\n保留 Tailscale · 点右上角恢复分流`,
        icon: "lock.shield.fill",
        "icon-color": "#FF9500",
      });
    } else {
      $done({
        title: "全局锁单 IP · 已关闭",
        content: `规则分流中 · 预设：${displayPolicy}\n点右上角 → 一键锁定全局`,
        icon: "lock.open.fill",
        "icon-color": "#34C759",
      });
    }
  } catch (err) {
    $done({
      title: "全局锁单 IP",
      content: `状态读取失败：${err && err.message ? err.message : String(err)}`,
      icon: "xmark.octagon.fill",
      "icon-color": "#FF3B30",
    });
  }
})();
