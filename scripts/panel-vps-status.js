/*
 * Carson Surge Panel: Fleet Status（风格 A：动态置顶 + 行首三色圆灯）
 * 读取 oci-phx-1 Tailscale 内网只读接口（100.127.150.64:18799/status）
 * 向下兼容基础字段，并自动渲染扩展字段（disk / warn / magpie_ok / radar_ok / phx_data_pct）
 * 需在 [Script] 段传入 argument="url=http://100.127.150.64:18799/status"
 */
const args = Object.fromEntries(
  (typeof $argument === "string" ? $argument : "")
    .split("&")
    .filter(Boolean)
    .map((kv) => {
      const idx = kv.indexOf("=");
      return idx === -1 ? [kv, ""] : [kv.slice(0, idx), kv.slice(idx + 1)];
    })
);

const STATUS_URL = args.url || "http://100.127.150.64:18799/status";

const SHORT_NAMES = {
  "oci-phx-1": "phx",
  "oci-amd-1": "amd1",
  "oci-amd-2": "amd2",
  "az-my-1": "az",
  "us-1": "us1",
  "us-2": "us2",
};

const GROUP_OCI = ["oci-phx-1", "oci-amd-1", "oci-amd-2"];
const GROUP_OVERSEAS = ["az-my-1", "us-1", "us-2"];
const GROUP_TERMS = ["伞伞", "刀刀", "MBP", "Duo", "XIX"];

function shortName(name) {
  return SHORT_NAMES[name] || name;
}

function fmtNode(node) {
  const sn = shortName(node.name);
  return node.disk != null ? `${sn} ${node.disk}%` : sn;
}

const t0 = Date.now();

$httpClient.get({ url: STATUS_URL, timeout: 4 }, (err, resp, body) => {
  const ms = Date.now() - t0;
  if (err || !resp || resp.status !== 200) {
    $done({
      title: "Fleet Status · 隧道不可达",
      content: `🔴 无法连接 oci-phx-1 (${ms}ms)\n请检查 Surge 内置 Tailscale 或主机状态`,
      icon: "server.rack",
      "icon-color": "#FF3B30",
    });
    return;
  }

  let data;
  try {
    data = JSON.parse(body);
  } catch (e) {
    $done({
      title: "Fleet Status · 返回解析失败",
      content: `🟡 HTTP ${resp.status} (${ms}ms)`,
      icon: "server.rack",
      "icon-color": "#FF9500",
    });
    return;
  }

  const nodes = Array.isArray(data.nodes) ? data.nodes : [];
  const offlineNames = [];
  const warns = [];
  const warnedSet = new Set();
  const byName = new Map();

  let phxOffline = false;
  for (const n of nodes) {
    byName.set(n.name, n);
    if (!n.online) {
      offlineNames.push(shortName(n.name));
      if (n.name === "oci-phx-1") phxOffline = true;
    } else if (n.warn === true || (typeof n.disk === "number" && n.disk >= 80)) {
      warns.push(fmtNode(n));
      warnedSet.add(n.name);
    }
  }

  const hasMagpie = typeof data.magpie_ok === "boolean";
  const hasRadar = typeof data.radar_ok === "boolean";
  if (hasMagpie && !data.magpie_ok) warns.push("Magpie 异常");
  if (hasRadar && !data.radar_ok) warns.push("雷达异常");
  if (typeof data.phx_data_pct === "number" && data.phx_data_pct >= 85) {
    warns.push(`/data ${data.phx_data_pct}%`);
  }

  const lines = [];
  if (offlineNames.length > 0) {
    lines.push(`🔴 离线: ${offlineNames.join(" · ")}`);
  }
  if (warns.length > 0) {
    lines.push(`🟡 预警: ${warns.join(" · ")}`);
  }

  const healthyOf = (group) =>
    group
      .map((k) => byName.get(k))
      .filter((n) => n && n.online && !warnedSet.has(n.name));

  const ociOk = healthyOf(GROUP_OCI);
  if (ociOk.length > 0) {
    lines.push(`🟢 ${ociOk.map(fmtNode).join(" · ")}`);
  }

  const overseasOk = healthyOf(GROUP_OVERSEAS);
  if (overseasOk.length > 0) {
    lines.push(`🟢 ${overseasOk.map(fmtNode).join(" · ")}`);
  }

  const termsOk = healthyOf(GROUP_TERMS);
  if (termsOk.length > 0) {
    lines.push(`🟢 ${termsOk.map((n) => shortName(n.name)).join(" · ")}`);
  }

  if (hasMagpie || hasRadar) {
    const parts = [];
    if (hasMagpie) parts.push("Magpie");
    if (hasRadar) parts.push("雷达");
    if (typeof data.phx_data_pct === "number") parts.push(`/data ${data.phx_data_pct}%`);
    if (data.phx_load != null) parts.push(`负载 ${data.phx_load}`);
    const coreWarn = (hasMagpie && !data.magpie_ok) || (hasRadar && !data.radar_ok) || (typeof data.phx_data_pct === "number" && data.phx_data_pct >= 85);
    lines.push(`${coreWarn ? "🟡" : "🟢"} ${parts.join(" · ")}`);
  } else {
    lines.push(`🟢 负载 ${data.phx_load} · 内存 ${data.phx_mem_pct}% · ${ms}ms`);
  }

  let color = "#34C759";
  if ((hasMagpie && !data.magpie_ok) || phxOffline) {
    color = "#FF3B30";
  } else if (offlineNames.length > 0 || warns.length > 0) {
    color = "#FF9500";
  }

  $done({
    title: `Fleet Status · ${data.online}/${data.total} 在线`,
    content: lines.join("\n"),
    icon: "server.rack",
    "icon-color": color,
  });
});
