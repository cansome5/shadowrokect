/*
 * Carson Surge Script: 外链中转页自动解码直跳 + URL 追踪参数清理
 * 支持知乎 / 微博 / CSDN / 掘金 / 少数派
 */
const TRACK_PARAMS = new Set(["fbclid", "spm", "vd_source"]);

function getQueryParam(url, keys) {
  const qIdx = url.indexOf("?");
  if (qIdx === -1) return null;
  const hashIdx = url.indexOf("#", qIdx);
  const query = url.slice(qIdx + 1, hashIdx === -1 ? undefined : hashIdx);
  for (const part of query.split("&")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const k = part.slice(0, eq);
    if (keys.includes(k)) {
      return part.slice(eq + 1);
    }
  }
  return null;
}

function cleanTrackingParams(rawUrl) {
  const hashIdx = rawUrl.indexOf("#");
  const hash = hashIdx === -1 ? "" : rawUrl.slice(hashIdx);
  const noHash = hashIdx === -1 ? rawUrl : rawUrl.slice(0, hashIdx);
  const qIdx = noHash.indexOf("?");
  if (qIdx === -1) return rawUrl;

  const base = noHash.slice(0, qIdx);
  const query = noHash.slice(qIdx + 1);
  const kept = query
    .split("&")
    .filter((part) => {
      if (!part) return false;
      const eq = part.indexOf("=");
      const k = (eq === -1 ? part : part.slice(0, eq)).toLowerCase();
      return !k.startsWith("utm_") && !TRACK_PARAMS.has(k);
    });

  return kept.length > 0 ? `${base}?${kept.join("&")}${hash}` : `${base}${hash}`;
}

const reqUrl = ($request && $request.url) || "";
let keys = null;

if (/^https?:\/\/link\.zhihu\.com\/\?/.test(reqUrl)) {
  keys = ["target"];
} else if (/^https?:\/\/weibo\.cn\/sinaurl\?/.test(reqUrl)) {
  keys = ["u", "toasturl"];
} else if (/^https?:\/\/link\.csdn\.net\/\?/.test(reqUrl)) {
  keys = ["target"];
} else if (/^https?:\/\/link\.juejin\.cn\/\?/.test(reqUrl)) {
  keys = ["target"];
} else if (/^https?:\/\/sspai\.com\/link\?/.test(reqUrl)) {
  keys = ["target"];
}

if (!keys) {
  $done({});
} else {
  const rawTarget = getQueryParam(reqUrl, keys);
  if (!rawTarget) {
    $done({});
  } else {
    let decoded = rawTarget;
    try {
      decoded = decodeURIComponent(rawTarget.replace(/\+/g, "%20"));
    } catch (e) {
      decoded = rawTarget;
    }
    if (/^https?:\/\//i.test(decoded)) {
      const cleaned = cleanTrackingParams(decoded);
      $done({
        response: {
          status: 302,
          headers: {
            Location: cleaned,
          },
        },
      });
    } else {
      $done({});
    }
  }
}
