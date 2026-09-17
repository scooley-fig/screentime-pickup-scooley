import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const subdomain = "pickup";
const projectName = "Pickup";

function run(command, args, extraEnv = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, ...extraEnv },
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

function isInitialized() {
  const envPath = join(root, ".env");
  if (!existsSync(envPath)) return false;
  return /^FIGMA_PROJECT_ID=.+/m.test(readFileSync(envPath, "utf8"));
}

function assertStandaloneBuild() {
  const buildId = join(root, ".next/BUILD_ID");
  const server = join(root, ".next/standalone/server.js");
  if (!existsSync(buildId) || !existsSync(server)) {
    console.error(
      "Figma Cloud needs a Next.js standalone build. Expected .next/BUILD_ID and .next/standalone/server.js after `npm run build`.",
    );
    process.exit(1);
  }
}

const initialized = isInitialized();

console.log("Building Next.js standalone output for Figma Cloud…");
run("npm", ["run", "build"], { FIGMA_EXTRACT_SCHEDULES: "true" });
assertStandaloneBuild();

const deployArgs = [
  "--yes",
  "@payloadcms/figma@alpha",
  "deploy",
  "-y",
  "--skip-build",
  "--adapter",
  "nextjs",
  "--output",
  ".next",
];

if (!initialized) {
  console.log(
    `No FIGMA_PROJECT_ID in .env — creating a Figma Cloud project at https://${subdomain}.figma.site`,
  );
  deployArgs.push(
    "--name",
    projectName,
    "--description",
    "Pickup marketplace demo",
    "--subdomain",
    subdomain,
  );
} else {
  console.log(
    "FIGMA_PROJECT_ID found in .env — updating the existing Figma Cloud project.",
  );
}

run("npx", deployArgs);

console.log(
  initialized
    ? "Deploy submitted. The live URL is the subdomain already bound to this project (usually https://pickup.figma.site). It typically takes 2–3 minutes to finish."
    : `Deploy submitted. Canonical URL: https://${subdomain}.figma.site (usually 2–3 minutes to finish).`,
);
