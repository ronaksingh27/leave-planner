// Draws share images (one per holiday list) and app icons with headless Chrome into public/. Run after a build, then build again.
import fs from "node:fs"; import { chromium } from "@playwright/test";
const og = JSON.parse(fs.readFileSync("dist/og.json", "utf8")), b = await chromium.launch({ executablePath: process.env.CHROME }), p = await b.newPage({ viewport: { width: 1200, height: 630 } }); fs.mkdirSync("public/og", { recursive: true });
const font = `font-family:ui-rounded,"Nunito","Arial Rounded MT Bold","Noto Sans",system-ui,sans-serif`;
for (const [k, o] of Object.entries<any>(og)) {
  await p.setContent(`<style>*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;background:#fffdf7;color:#15303d;${font}}.b{background:#dff0f9;padding:36px 60px 0;height:210px}.b svg{width:1080px;height:84px;display:block;margin-top:22px}.r0{fill:#e6e4dc}.r1{fill:#a9dbf3}.r2{fill:#3f9fd0}.r3{fill:#ffcd3a}.n{font-size:34px;font-weight:700}.m{padding:26px 60px}.x{font-size:150px;font-weight:800;line-height:1.05;letter-spacing:-5px}.y{font-size:46px;font-weight:600}.z{font-size:30px;color:#50666f;margin-top:22px}</style><div class=b><div class=n>Leave Planner 2027${o.name ? `: ${o.name}` : ""}</div>${o.ribbon}</div><div class=m><div class=x>${o.days} days off</div><div class=y>in ${o.breaks} breaks, using ${o.leaves} leaves</div><div class=z>Exact dates at leave-planner.duckdns.org</div></div>`);
  await p.screenshot({ path: `public/og/${k}.png` });
}
fs.writeFileSync("public/og/numbers.json", JSON.stringify(Object.fromEntries(Object.entries<any>(og).map(([k, o]) => [k, [o.name, o.days, o.breaks, o.leaves]]))));
const svg = fs.readFileSync("public/icon.svg", "utf8");
for (const [s, name, pad] of [[180, "icon-180", 0], [192, "icon-192", 0], [512, "icon-512", 0], [512, "icon-mask-512", 1]] as const) {
  await p.setViewportSize({ width: s, height: s });
  await p.setContent(`<style>*{margin:0}body{background:${pad || s === 180 ? "#dff0f9" : "transparent"}}svg{display:block;width:${pad ? 76 : 100}vw;margin:${pad ? 12 : 0}vw}</style>${svg}`); await p.screenshot({ path: `public/${name}.png`, omitBackground: true });
}
await b.close();
