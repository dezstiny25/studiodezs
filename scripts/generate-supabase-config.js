const fs = require("node:fs");
const path = require("node:path");

const url = (process.env.SUPABASE_URL || "").trim();
const anonKey = (process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || "").trim();
const siteUrl = (process.env.SITE_URL || "https://studiodezs.com").trim();

if (Boolean(url) !== Boolean(anonKey)) {
  throw new Error("Set both SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (or SUPABASE_ANON_KEY), or leave both empty.");
}

for (const [label, value] of [["SUPABASE_URL", url], ["SITE_URL", siteUrl]]) {
  if (!value) continue;
  const parsed = new URL(value);
  if (parsed.protocol !== "https:" && parsed.hostname !== "localhost") {
    throw new Error(`${label} must use HTTPS except for localhost.`);
  }
}

const config = {
  url,
  anonKey,
  siteUrl: new URL(siteUrl).origin,
};
const output = `window.STUDIO_DEZS_SUPABASE_CONFIG = ${JSON.stringify(config, null, 2)};\n`;
const outputPath = path.join(__dirname, "..", "supabase", "public-config.js");
fs.writeFileSync(outputPath, output, "utf8");
console.log(`Generated ${path.relative(process.cwd(), outputPath)} with ${url ? "Supabase" : "empty"} public settings.`);
