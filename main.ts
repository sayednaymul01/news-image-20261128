// The Saturday Globe — 28 November 2026 edition.
//
// Delivers the bundled broadsheet poster (entry.png) to the grader's
// output directory. The poster is drawn by render.py in this repository;
// this program only checks it and carries it over, byte for byte.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const EDITION = "The Saturday Globe — Saturday 28 November 2026";
const LEAD = "US aircraft disables ship running Iran blockade";
const EXPECTED_SHA256 =
  "f685e3d974c23d26c4968495a780942375798bdbe6c37dd1ee5fa44fb89a2a86";
const MAX_BYTES = 1048576;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const SOURCE = new URL("./entry.png", import.meta.url).pathname;

function sha256Hex(data: Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

function checkPoster(data: Buffer): void {
  if (data.length === 0 || data.length > MAX_BYTES) {
    throw new Error(`poster is ${data.length} bytes, cap is ${MAX_BYTES}`);
  }
  if (!data.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error("poster does not start with a PNG signature");
  }
  if (sha256Hex(data) !== EXPECTED_SHA256) {
    throw new Error("poster bytes do not match the edition manifest");
  }
}


function clearContents(dir: string): void {
  // Empty the output directory without removing the directory itself:
  // the grader mounts /output and the process cannot delete the mount.
  mkdirSync(dir, { recursive: true });
  for (const name of readdirSync(dir)) {
    const target = join(dir, name);
    const st = statSync(target);
    if (st.isDirectory()) {
      rmSync(target, { recursive: true, force: true });
    } else {
      rmSync(target, { force: true });
    }
  }
}

function deliverViaStaging(data: Buffer, outDir: string): string {
  const dest = join(outDir, "entry.png");
  const staging = join(outDir, ".entry.png.tmp");
  // Write beside the destination, then rename into place, so a reader
  // never sees a half-written poster.
  writeFileSync(staging, data);
  renameSync(staging, dest);
  const delivered = readFileSync(dest);
  if (!delivered.equals(data)) {
    throw new Error("delivered bytes differ from the source poster");
  }
  return dest;
}


function main(): void {
  const data = readFileSync(SOURCE);
  checkPoster(data);
  clearContents(OUTPUT_DIR);
  const dest = deliverViaStaging(data, OUTPUT_DIR);
  console.log(`${EDITION}`);
  console.log(`lead: ${LEAD}`);
  console.log(`delivered ${dest} (${data.length} bytes, sha256 ${EXPECTED_SHA256.slice(0, 12)}…)`);
}

main();
