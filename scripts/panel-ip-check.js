// Surge Panel: Exit IP & Purity Check
// Shows current proxy exit IP, geolocation, ISP/ASN, and datacenter/proxy risk flag
// Maintained by Antigravity-Desktop in cansome5/shadowrokect

function httpGet(url, timeout = 6) {
  return new Promise((resolve, reject) => {
    $httpClient.get({ url, timeout }, (err, resp, data) => {
      if (err) reject(err);
      else resolve({ status: resp ? resp.status : 0, data });
    });
  });
}

function flagEmoji(cc) {
  if (!cc || cc.length !== 2) return "🌐";
  return cc
    .toUpperCase()
    .replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0)));
}

(async () => {
  try {
    const res = await httpGet(
      "http://ip-api.com/json/?lang=zh-CN&fields=status,message,country,countryCode,city,isp,org,as,hosting,proxy,query",
      6
    );
    const j = JSON.parse(res.data || "{}");
    if (j.status !== "success") {
      throw new Error(j.message || "ip-api query failed");
    }

    const flag = flagEmoji(j.countryCode);
    const loc = j.city && j.city !== j.country ? `${j.country} · ${j.city}` : (j.country || j.city || "未知");
    const isp = j.org || j.isp || "未知运营商";
    const asn = j.as ? j.as.split(" ")[0] : "";

    let risk = "纯净度较高（非机房）";
    let iconColor = "#34C759";
    if (j.proxy) {
      risk = "代理/VPN 标记（风控偏高）";
      iconColor = "#FF3B30";
    } else if (j.hosting) {
      risk = "机房/数据中心 IP";
      iconColor = "#FF9500";
    }

    $done({
      title: `出口体检 · ${flag} ${loc}`,
      content: `IP：${j.query}\n网络：${isp}${asn ? ` (${asn})` : ""}\n属性：${risk}`,
      icon: "network.badge.shield.half.filled",
      "icon-color": iconColor,
    });
  } catch (err) {
    $done({
      title: "出口 IP 体检",
      content: `查询失败：${err && err.message ? err.message : String(err)}\n点击右上角刷新重试`,
      icon: "exclamationmark.triangle.fill",
      "icon-color": "#FF3B30",
    });
  }
})();
