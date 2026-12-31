import { createHash } from "node:crypto";
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const desktopDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const releaseDir = join(desktopDir, "release");
const suffixes = [".exe", ".AppImage", ".deb", ".dmg"];

let names;
try {
  names = readdirSync(releaseDir);
} catch {
  console.error("ERROR: no existe desktop/release; compila primero.");
  process.exit(1);
}

const artifacts = names
  .filter((name) => suffixes.some((suffix) => name.endsWith(suffix)))
  .sort();
if (artifacts.length === 0) {
  console.error("ERROR: no se encontraron instaladores en desktop/release.");
  process.exit(1);
}

const expectedChecksums = new Set(artifacts.map((name) => `${name}.sha256`));
for (const name of names) {
  if (name.endsWith(".sha256") && !expectedChecksums.has(name)) {
    rmSync(join(releaseDir, name), { force: true });
  }
}

for (const name of artifacts) {
  const file = join(releaseDir, name);
  const hash = createHash("sha256").update(readFileSync(file)).digest("hex");
  writeFileSync(join(releaseDir, `${name}.sha256`), `${hash} *${name}\n`, "utf8");
  console.log(`${hash} *${name}`);
}
