// Surge Panel: Core Services & Tailscale Latency Check (compact 3-line layout)
// Optional argument="ts_url=http://100.x.x.x:port/" for private Tailscale peer check
// Maintained by Antigravity-Desktop in cansome5/shadowrokect

function parseArgs(argStr) {
  const out = {};
  if (!argStr) return out;
  for (const part of String(argStr).split("&")) {
    const idx = part.indexOf("=");
    if (idx > 0) {
      out[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
    }
  }
  return out;
}

function probe(name, url, timeout = 4) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    $httpClient.get({ url, timeout }, (err, resp) => {
      const ms = Date.now() - t0;
      if (err || !resp) {
        resolve({ name, ok: false, ms, text: `🔴${name} 超时` });
      } else {
        const dot = ms < 300 ? "🟢" : ms < 800 ? "🟡" : "🟠";
        resolve({ name, ok: true, ms, text: `${dot}${name} ${ms}ms` });
      }
    });
  });
}

(async () => {
  const args = parseArgs(typeof $argument !== "undefined" ? $argument : "");
  const targets = [
    ["Google", "https://www.google.com/generate_204"],
    ["YT", "https://www.youtube.com/generate_204"],
    ["GPT", "https://chatgpt.com/cdn-cgi/trace"],
    ["Claude", "https://claude.ai/cdn-cgi/trace"],
    ["Gemini", "https://gemini.google.com/"],
    ["GitHub", "https://github.com/robots.txt"],
  ];

  if (args.ts_url) {
    targets[5] = ["Tailscale", args.ts_url];
  }

  const results = await Promise.all(targets.map(([n, u]) => probe(n, u, 4)));
  const okCount = results.filter((r) => r.ok).length;

  const lines = [];
  for (let i = 0; i < results.length; i += 2) {
    const left = results[i].text;
    const right = results[i + 1] ? results[i + 1].text : "";
    lines.push(right ? `${left} · ${right}` : left);
  }

  const color =
    okCount === results.length
      ? "#34C759"
      : okCount >= 4
      ? "#FF9500"
      : "#FF3B30";

  $done({
    title: `主力服务体检 · ${okCount}/${results.length} 畅通`,
    content: lines.join("\n"),
    icon: "waveform.path.ecg",
    "icon-color": color,
  });
})();
