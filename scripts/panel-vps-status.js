/*
 * Carson Surge Panel: VPS & Tailscale 节点状态
 * 读取 oci-phx-1 Tailscale 内网只读接口（100.127.150.64:18799/status）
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
const t0 = Date.now();

$httpClient.get({ url: STATUS_URL, timeout: 4 }, (err, resp, body) => {
  const ms = Date.now() - t0;
  if (err || !resp || resp.status !== 200) {
    $done({
      title: "VPS · Tailscale 不可达",
      content: `隧道超时或断开 (${ms}ms)\n请检查 Surge 内置 Tailscale 或 oci-phx-1`,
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
      title: "VPS · 返回解析失败",
      content: `HTTP ${resp.status} (${ms}ms)`,
      icon: "server.rack",
      "icon-color": "#FF9500",
    });
    return;
  }

  const nodes = Array.isArray(data.nodes) ? data.nodes : [];
  const lines = [];
  for (let i = 0; i < nodes.length; i += 2) {
    const a = nodes[i];
    const b = nodes[i + 1];
    const sA = `${a.online ? "🟢" : "🔴"} ${a.name}`;
    const sB = b ? `   ${b.online ? "🟢" : "🔴"} ${b.name}` : "";
    lines.push(sA + sB);
  }
  lines.push(`oci-phx-1 负载 ${data.phx_load} · 内存 ${data.phx_mem_pct}% · ${ms}ms`);

  const allUp = data.online === data.total;
  const color = allUp ? "#34C759" : data.online >= Math.ceil(data.total / 2) ? "#FF9500" : "#FF3B30";

  $done({
    title: `VPS · Tailscale ${data.online}/${data.total} 在线`,
    content: lines.join("\n"),
    icon: "server.rack",
    "icon-color": color,
  });
});
