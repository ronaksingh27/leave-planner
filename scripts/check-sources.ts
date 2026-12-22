// Weekly: does every notification link still open? Needs open internet, so it runs in GitHub Actions, not in the build.
import fs from "node:fs"; let bad = 0;
for (const f of fs.readdirSync("data/holidays")) { const l = JSON.parse(fs.readFileSync("data/holidays/" + f, "utf8")); let s = "";
  for (let i = 0; i < 3 && s !== "200"; i++) try { s = String((await fetch(l.source, { signal: AbortSignal.timeout(30000) })).status); } catch (e) { s = (e as Error).name; }
  console.log(s, l.name, l.source); if (s !== "200") bad++; }
process.exit(bad ? 1 : 0);
