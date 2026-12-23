/**
 * Parity harness shared plumbing.
 *
 * Spawns the real API process against the selected driver, hits the endpoint
 * matrix, normalizes volatile fields, and compares responses.
 */
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const API_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);

const VOLATILE_KEYS = new Set(["generatedAt", "timestamp"]);

/*
 * Fields derived from the current clock rather than from stored data.
 * They differ on every run and carry no migration signal.
 */
const VOLATILE_PATHS = new Set([
  "uptime",
  "data.book.created_at",
  "data.current_cycle_stats.estimated_completion",
  "data.period.to",
]);

export function normalize(value, path = "") {
  if (Array.isArray(value)) {
    return value.map((item, index) => normalize(item, `${path}[${index}]`));
  }
  if (value && typeof value === "object") {
    const out = {};
    for (const key of Object.keys(value).sort()) {
      const childPath = path ? `${path}.${key}` : key;
      out[key] =
        VOLATILE_KEYS.has(key) || VOLATILE_PATHS.has(childPath)
          ? "<volatile>"
          : normalize(value[key], childPath);
    }
    return out;
  }
  return value;
}

export async function startApi({ driver, port }) {
  const child = spawn(process.execPath, ["index.js"], {
    cwd: API_ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      DB_DRIVER: driver,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  let output = "";
  child.stdout.on("data", (chunk) => {
    output += chunk.toString();
  });
  child.stderr.on("data", (chunk) => {
    output += chunk.toString();
  });

  const baseUrl = `http://127.0.0.1:${port}`;

  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (child.exitCode !== null) {
      throw new Error(`API exited early (code ${child.exitCode}):\n${output}`);
    }
    try {
      const res = await fetch(`${baseUrl}/api/healthCheck`);
      if (res.status === 200) {
        return { baseUrl, child, getOutput: () => output };
      }
    } catch {
      // not listening yet
    }
    await delay(500);
  }

  child.kill();
  throw new Error(`API did not become healthy in time:\n${output}`);
}

export async function stopApi(child) {
  if (!child || child.exitCode !== null) return;
  child.kill("SIGTERM");
  await delay(300);
  if (child.exitCode === null) {
    child.kill("SIGKILL");
  }
}

export async function captureCases(baseUrl, cases) {
  const results = {};
  for (const route of cases) {
    const res = await fetch(`${baseUrl}${route}`);
    let body;
    const text = await res.text();
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
    results[route] = { status: res.status, body: normalize(body) };
  }
  return results;
}

export function diff(baseline, current, pathPrefix = "") {
  const differences = [];

  if (baseline === current) return differences;

  const baseType = Array.isArray(baseline)
    ? "array"
    : baseline === null
      ? "null"
      : typeof baseline;
  const currType = Array.isArray(current)
    ? "array"
    : current === null
      ? "null"
      : typeof current;

  if (baseType !== currType) {
    differences.push(
      `${pathPrefix || "/"}: type ${baseType} -> ${currType} (${JSON.stringify(baseline)} -> ${JSON.stringify(current)})`,
    );
    return differences;
  }

  if (baseType === "array") {
    if (baseline.length !== current.length) {
      differences.push(
        `${pathPrefix}: length ${baseline.length} -> ${current.length}`,
      );
    }
    const len = Math.max(baseline.length, current.length);
    for (let i = 0; i < len; i += 1) {
      differences.push(...diff(baseline[i], current[i], `${pathPrefix}[${i}]`));
    }
    return differences;
  }

  if (baseType === "object") {
    const baseKeys = Object.keys(baseline);
    const currKeys = Object.keys(current);
    for (const key of baseKeys) {
      if (!(key in current)) {
        differences.push(`${pathPrefix}.${key}: missing in current`);
        continue;
      }
      differences.push(
        ...diff(baseline[key], current[key], `${pathPrefix}.${key}`),
      );
    }
    for (const key of currKeys) {
      if (!(key in baseline)) {
        differences.push(`${pathPrefix}.${key}: unexpected in current`);
      }
    }
    return differences;
  }

  differences.push(
    `${pathPrefix || "/"}: ${JSON.stringify(baseline)} -> ${JSON.stringify(current)}`,
  );
  return differences;
}
