import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const SITES = {
  staging: {
    envFile: ".env.staging-figma",
    url: "https://pickup-staging.figma.site",
  },
  production: {
    envFile: ".env.production-figma",
    url: "the main Pickup Figma Cloud site",
  },
};

const target = process.argv[2];
const site = SITES[target];

if (!site) {
  console.error(
    "Usage: node scripts/deploy-figma.mjs <staging|production>\n" +
      "staging deploys WIP to pickup-staging without touching the main site.",
  );
  process.exit(1);
}

function readEnv(path) {
  const vars = {};
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    vars[trimmed.slice(0, eq)] = trimmed.slice(eq + 1);
  }
  return vars;
}

const envPath = join(root, site.envFile);
let env;
try {
  env = readEnv(envPath);
} catch {
  console.error(`Missing ${site.envFile}. This file is gitignored and holds FIGMA_PROJECT_ID.`);
  process.exit(1);
}

const projectId = env.FIGMA_PROJECT_ID?.trim();
if (!projectId) {
  console.error(`${site.envFile} has no FIGMA_PROJECT_ID.`);
  process.exit(1);
}

function run(command, args, extraEnv = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, ...extraEnv },
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run("npm", ["run", "build"], { FIGMA_EXTRACT_SCHEDULES: "true" });
run("npx", [
  "@payloadcms/figma@alpha",
  "deploy",
  "-y",
  "--skip-build",
  "--adapter",
  "nextjs",
  "--output",
  ".next",
  "--id",
  projectId,
]);

console.log(`Deployed ${target} → ${site.url}`);
console.log("The live URL usually takes 2–3 minutes to finish updating.");
