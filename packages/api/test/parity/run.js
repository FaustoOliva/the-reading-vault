/**
 * Parity CLI.
 *
 *   node test/parity/run.js capture <driver>
 *   node test/parity/run.js compare <driver>
 *
 * `capture` boots the API against <driver> and freezes the normalized
 * responses of the endpoint matrix into baseline.<driver>.json.
 * `compare` replays the matrix against <driver> and diffs it against
 * baseline.mssql.json (the pre-migration reference).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parityCases } from "./cases.js";
import { captureCases, diff, startApi, stopApi } from "./harness.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PARITY_PORT || 4099);
const BASELINE_DRIVER = "mssql";

const [, , command, driver] = process.argv;

if (!command || !driver) {
  console.error("Usage: node test/parity/run.js <capture|compare> <driver>");
  process.exit(1);
}

const baselineFile = path.join(HERE, `baseline.${BASELINE_DRIVER}.json`);
const captureFile = path.join(HERE, `baseline.${driver}.json`);

let api;
try {
  api = await startApi({ driver, port: PORT });
  const results = await captureCases(api.baseUrl, parityCases);

  if (command === "capture") {
    fs.writeFileSync(captureFile, JSON.stringify(results, null, 2));
    console.log(`Captured ${Object.keys(results).length} cases -> ${captureFile}`);
  } else if (command === "compare") {
    if (!fs.existsSync(baselineFile)) {
      console.error(`Missing baseline ${baselineFile}. Run capture first.`);
      process.exit(1);
    }
    const baseline = JSON.parse(fs.readFileSync(baselineFile, "utf8"));
    const failures = [];
    for (const route of parityCases) {
      const current = results[route];
      if (!current) {
        failures.push({ route, differences: ["missing current result"] });
        continue;
      }
      if (current.status >= 500) {
        failures.push({ route, differences: [`HTTP ${current.status}: ${JSON.stringify(current.body).slice(0, 300)}`] });
        continue;
      }
      const differences = diff(baseline[route], current);
      if (differences.length > 0) {
        failures.push({ route, differences });
      }
    }

    if (failures.length === 0) {
      console.log(`PARITY OK — ${parityCases.length} cases identical to ${BASELINE_DRIVER} baseline`);
    } else {
      console.log(`PARITY FAILED — ${failures.length}/${parityCases.length} cases differ\n`);
      for (const failure of failures) {
        console.log(`✗ ${failure.route}`);
        for (const d of failure.differences.slice(0, 8)) {
          console.log(`    ${d}`);
        }
        if (failure.differences.length > 8) {
          console.log(`    ... and ${failure.differences.length - 8} more`);
        }
      }
      process.exitCode = 1;
    }
  } else {
    console.error(`Unknown command: ${command}`);
    process.exitCode = 1;
  }
} catch (error) {
  console.error("Parity harness error:", error.message);
  process.exitCode = 1;
} finally {
  await stopApi(api?.child);
}
