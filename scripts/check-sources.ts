// Weekly: does every notification link still open? An error page fails the job. No connection at all is only a warning,
// because some Indian sites refuse GitHub's servers; open those by hand now and then.
// Needs open internet, so it runs in GitHub Actions, not in the build.
import fs from "node:fs"; let bad = 0;
for (const f of fs.readdirSync("data/holidays")) { const l = JSON.parse(fs.readFileSync("data/holidays/" + f, "utf8")); let s = "";
  for (let i = 0; i < 3 && s !== "200"; i++) try { s = String((await fetch(l.source, { signal: AbortSignal.timeout(30000) })).status); } catch (e) { s = (e as Error).name; }
  console.log(s, l.name, l.source); if (/^[45]/.test(s)) bad++; else if (s !== "200") console.log(`::warning::${l.name}: could not connect from here. Open the link in a browser to check it.`); }
process.exit(bad ? 1 : 0);
