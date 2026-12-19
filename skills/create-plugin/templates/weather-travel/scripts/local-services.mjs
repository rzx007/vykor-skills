// This must work in a standalone plugin project without a Nomi installation.
export function localServiceOrigins(desktop) {
  const origins = new Set();
  for (const entries of Object.values(desktop.slots ?? {})) {
    for (const entry of entries) {
      if (entry.mcpApp || !(entry.html || entry.url)) continue;
      for (const value of [entry.url, ...(entry.network?.allowedOrigins ?? [])]) {
        if (!value) continue;
        const url = URL.parse(value);
        if (!url || !["http:", "https:"].includes(url.protocol)) continue;
        const host = url.hostname.replace(/\.$/, "");
        if (host === "localhost" || host.endsWith(".localhost") || host === "[::1]" || /^127(?:\.\d+){3}$/.test(host)) {
          origins.add(url.origin);
        }
      }
    }
  }
  return [...origins].sort();
}

export function warnLocalServices(desktop, id) {
  const origins = localServiceOrigins(desktop);
  if (origins.length) console.warn(`警告：${id} 依赖本机服务（${origins.join("、")}）。安装后将访问使用者自己的电脑。发布前请确认是否需要换成生产地址。`);
}
