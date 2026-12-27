// Surge Home Panel: One-tap toggle for "全局锁单IP (保留Tailscale)" module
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

async function getSelectedGlobalPolicy() {
  try {
    const res = await httpAPI(
      "GET",
      `/v1/policy_groups/select?group_name=${encodeURIComponent(GROUP_NAME)}`,
      null
    );
    return (res && res.policy) ? res.policy : "";
  } catch (_) {
    return "";
  }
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
        content: "未检测到模块，请先在「配置 → 模块」安装\nGlobal-Lock-Keep-Tailscale.sgmodule",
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

    const selected = await getSelectedGlobalPolicy();
    const policyLine = selected ? `出口：${selected}` : `出口：${GROUP_NAME}`;

    if (isOn) {
      $done({
        title: "全局锁单 IP · 已开启",
        content: `${policyLine}（保 Tailscale）\n点击右上角刷新按钮 → 恢复规则分流`,
        icon: "lock.shield.fill",
        "icon-color": "#FF9500",
      });
    } else {
      $done({
        title: "全局锁单 IP · 已关闭",
        content: `当前：正常规则分流（预设 ${selected || GROUP_NAME}）\n点击右上角刷新按钮 → 一键锁定全局`,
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
