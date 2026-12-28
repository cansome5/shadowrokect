// Surge Home Panel: 4-state Proxy Mode card (Plan A: display 4 states + one-tap reset)
// States: 默认规则 / 指定节点 / 全局锁单IP / 全流量直连 (all keep Tailscale)
// Maintained by Antigravity-Desktop in cansome5/shadowrokect

const GLOBAL_EXACT = "全局锁单IP (保留Tailscale)";
const GLOBAL_FALLBACK = ["全局锁单IP", "Global-Lock"];
const DIRECT_EXACT = "直连模式 (保留Tailscale)";
const DIRECT_FALLBACK = ["直连模式", "Direct-Mode"];
const GLOBAL_GROUP = "Global IP";
const SELECTED_GROUP = "Selected IP";
const DEFAULT_ROUTE = "Default Route";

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

async function resolvePolicy(groupName) {
  const first = await getGroupSelection(groupName);
  if (!first) return groupName;
  let current = first;
  for (let i = 0; i < 3; i++) {
    const next = await getGroupSelection(current);
    if (!next || next === current) break;
    current = next;
  }
  return current !== first ? `${first}→${current}` : first;
}

async function resolveLeaf(groupName) {
  const first = await getGroupSelection(groupName);
  if (!first) return groupName;
  let current = first;
  for (let i = 0; i < 4; i++) {
    const next = await getGroupSelection(current);
    if (!next || next === current) break;
    current = next;
  }
  return current;
}

async function getOutboundMode() {
  try {
    const res = await httpAPI("GET", "/v1/outbound", null);
    return res && res.mode ? String(res.mode).toLowerCase() : "rule";
  } catch (_) {
    return "rule";
  }
}

async function flushDNS() {
  try {
    await httpAPI("POST", "/v1/dns/flush", null);
  } catch (_) {}
}

(async () => {
  try {
    const [modData, outboundMode, selectedPolicy] = await Promise.all([
      httpAPI("GET", "/v1/modules", null),
      getOutboundMode(),
      getGroupSelection(SELECTED_GROUP),
    ]);
    const available = modData.available || [];
    const enabled = modData.enabled || [];
    const globalMod = findModuleName(available, GLOBAL_EXACT, GLOBAL_FALLBACK);
    const directMod = findModuleName(available, DIRECT_EXACT, DIRECT_FALLBACK);

    if (!globalMod && !directMod) {
      $done({
        title: "代理模式",
        content: "未检测到全局/直连模块\n请先安装对应.sgmodule",
        icon: "exclamationmark.triangle.fill",
        "icon-color": "#FF9500",
      });
      return;
    }

    let isGlobal = Boolean(globalMod && enabled.includes(globalMod));
    let isDirect = Boolean(
      (directMod && enabled.includes(directMod)) || outboundMode === "direct"
    );
    let currentSelected = selectedPolicy;
    let isCustomNode =
      !isGlobal &&
      !isDirect &&
      Boolean(currentSelected) &&
      currentSelected !== DEFAULT_ROUTE;

    const isButton = typeof $trigger !== "undefined" && $trigger === "button";

    if (isButton) {
      if (isGlobal || isDirect || isCustomNode) {
        // One-tap reset everything back to Default Rule
        await httpAPI("POST", "/v1/outbound", { mode: "rule" });
        const patch = {};
        if (globalMod) patch[globalMod] = false;
        if (directMod) patch[directMod] = false;
        if (Object.keys(patch).length > 0) {
          await httpAPI("POST", "/v1/modules", patch);
        }
        try {
          await httpAPI("POST", "/v1/policy_groups/select", {
            group_name: SELECTED_GROUP,
            policy: DEFAULT_ROUTE,
          });
        } catch (_) {}
        await flushDNS();
        isGlobal = false;
        isDirect = false;
        isCustomNode = false;
        currentSelected = DEFAULT_ROUTE;
      } else if (globalMod) {
        // Default Rule -> Global Lock (ensure Direct off)
        await httpAPI("POST", "/v1/outbound", { mode: "rule" });
        const patch = { [globalMod]: true };
        if (directMod) patch[directMod] = false;
        await httpAPI("POST", "/v1/modules", patch);
        await flushDNS();
        isGlobal = true;
        isDirect = false;
        isCustomNode = false;
      }
    }

    if (isGlobal) {
      const globalLeaf = await resolveLeaf(GLOBAL_GROUP);
      $done({
        title: "代理模式·全局模式🟦",
        content: `当前IP：${globalLeaf}·Tailscale已保留\n点右上角一键回规则模式`,
        icon: "lock.shield",
        "icon-color": "#1B9AF7",
      });
    } else if (isDirect) {
      $done({
        title: "代理模式·直连模式🟩",
        content: "全流量直连·Tailscale已保留\n点右上角一键回规则模式",
        icon: "arrow.forward",
        "icon-color": "#34C759",
      });
    } else if (isCustomNode) {
      const selectedLeaf = await resolveLeaf(SELECTED_GROUP);
      $done({
        title: "代理模式·指定节点🟧",
        content: `当前IP：${selectedLeaf}·Tailscale已保留\n点右上角一键回规则模式`,
        icon: "mappin.and.ellipse",
        "icon-color": "#FD6631",
      });
    } else {
      const [defaultLeaf, globalLeaf] = await Promise.all([
        resolveLeaf(DEFAULT_ROUTE),
        resolveLeaf(GLOBAL_GROUP),
      ]);
      $done({
        title: "代理模式·规则模式🟪",
        content: `默认IP：${defaultLeaf}·全局预设：${globalLeaf}\n点右上角一键切全局模式`,
        icon: "arrow.triangle.branch",
        "icon-color": "#7B72E9",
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
