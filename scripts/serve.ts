// Static server for local use and tests. Mirrors the nginx rules that matter (gzip, 404 page, /c/ counters).
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib";
const T: Record<string, string> = { html: "text/html; charset=utf-8", js: "text/javascript", svg: "image/svg+xml", png: "image/png", json: "application/json", xml: "application/xml", txt: "text/plain", webmanifest: "application/manifest+json" };
const CSP = fs.readFileSync("deploy/csp.txt", "utf8").trim(); // the live policy, so tests run under it
const root = path.resolve("dist"), port = +(process.argv[2] ?? 4173);
http.createServer((q, r) => {
  const p = decodeURIComponent(q.url!.split("?")[0]); if (p.startsWith("/c/")) { r.writeHead(204).end(); return; }
  let f = path.join(root, p.endsWith("/") ? p + "index.html" : p), code = 200; if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { f = path.join(root, "404.html"); code = 404; }
  const e = f.split(".").pop()!, b = fs.readFileSync(f), z = /html|js|svg|json|xml|txt|webm/.test(e) && /gzip/.test(q.headers["accept-encoding"] ?? "");
  r.writeHead(code, { "content-type": T[e] ?? "application/octet-stream", "content-security-policy": CSP, "cache-control": p.startsWith("/a/") ? "public,max-age=31536000,immutable" : "no-cache", ...(z ? { "content-encoding": "gzip" } : {}) }).end(z ? zlib.gzipSync(b, { level: 9 }) : b);
}).listen(port, () => console.log("http://localhost:" + port));
