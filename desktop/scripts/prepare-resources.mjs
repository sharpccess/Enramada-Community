import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import AdmZip from "adm-zip";

const desktopDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = resolve(desktopDir, "..");
const resourcesDir = join(desktopDir, "resources");
const cacheDir = join(desktopDir, ".cache");

const PHP_RUNTIMES = {
  "win32-x64": {
    php: "8.4.29",
    source: "https://windows.php.net/downloads/releases/php-8.4.29-nts-Win32-vs17-x64.zip",
    file: "php-8.4.29-nts-Win32-vs17-x64.zip",
    sha256: "ed349675f2a8d34dd19867285465ee594e24157c4969c1fe7538366892f0eaa6",
    kind: "zip",
  },
  "linux-x64": {
    php: "8.4.23",
    source: "https://dl.static-php.dev/static-php-cli/common/php-8.4.23-cli-linux-x86_64.tar.gz",
    file: "php-8.4.23-cli-linux-x86_64.tar.gz",
    sha256: "1aeed5bc7967977ca5b1da7163acd91bf9ba3ac56037045d4e91ee2ff2712bb7",
    kind: "tar",
  },
  "darwin-x64": {
    php: "8.4.23",
    source: "https://dl.static-php.dev/static-php-cli/common/php-8.4.23-cli-macos-x86_64.tar.gz",
    file: "php-8.4.23-cli-macos-x86_64.tar.gz",
    sha256: "bd1c20f355e73a9f807b24ba62fd98f3a57bc08d063ebb3aa6393909e01ce89e",
    kind: "tar",
  },
  "darwin-arm64": {
    php: "8.4.23",
    source: "https://dl.static-php.dev/static-php-cli/common/php-8.4.23-cli-macos-aarch64.tar.gz",
    file: "php-8.4.23-cli-macos-aarch64.tar.gz",
    sha256: "bba286e442796dbd420d778a016e2817b31d5036d11b3ba316d19a60de912cdc",
    kind: "tar",
  },
};

function fail(message) {
  console.error(`ERROR: ${message}`);
  process.exit(1);
}

function parseArgs(argv) {
  let version = process.env.ENRAMADA_VERSION || "";
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--version" && argv[i + 1]) {
      version = argv[++i];
    } else if (arg.startsWith("--version=")) {
      version = arg.slice("--version=".length);
    }
  }
  if (!version) {
    version = JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8")).version;
  }
  return { version: String(version).replace(/^v/i, "").trim() };
}

function sha256File(file) {
  const hash = createHash("sha256");
  hash.update(readFileSync(file));
  return hash.digest("hex");
}

function sha256Text(text) {
  return createHash("sha256").update(text).digest("hex");
}

async function ensureDownloaded(runtime) {
  mkdirSync(cacheDir, { recursive: true });
  const archive = join(cacheDir, runtime.file);
  if (existsSync(archive)) {
    const actual = sha256File(archive);
    if (actual === runtime.sha256) {
      console.log(`PHP ${runtime.php}: usando caché ${runtime.file}`);
      return archive;
    }
    console.warn(`PHP ${runtime.php}: caché con SHA-256 incorrecto, se vuelve a descargar.`);
    rmSync(archive, { force: true });
  }

  console.log(`PHP ${runtime.php}: descargando ${runtime.source}`);
  const temp = `${archive}.part`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 180000);
  try {
    const res = await fetch(runtime.source, { redirect: "follow", signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
    const buf = Buffer.from(await res.arrayBuffer());
    writeFileSync(temp, buf);
    const actual = sha256Text(buf);
    if (actual !== runtime.sha256) {
      throw new Error(`SHA-256 inesperado (${actual}); se esperaba ${runtime.sha256}.`);
    }
    renameSync(temp, archive);
    console.log(`PHP ${runtime.php}: descargado y verificado (${buf.length} bytes)`);
    return archive;
  } catch (err) {
    rmSync(temp, { force: true });
    throw new Error(`No se pudo descargar ${runtime.source}: ${err.message}`);
  } finally {
    clearTimeout(timer);
  }
}

function extractWeb(version) {
  const zipPath = join(repoRoot, "release", `enramada-community-${version}.zip`);
  if (!existsSync(zipPath)) {
    fail(`No existe ${zipPath}. Genera primero el zip web de la versión ${version}.`);
  }
  const checksumPath = `${zipPath}.sha256`;
  if (!existsSync(checksumPath)) {
    fail(`No existe ${checksumPath}; no se puede verificar el zip web.`);
  }
  const expected = (readFileSync(checksumPath, "utf8").trim().split(/\s+/)[0] || "").toLowerCase();
  const actual = sha256File(zipPath);
  if (!/^[0-9a-f]{64}$/.test(expected) || actual !== expected) {
    fail(`El zip web no coincide con ${checksumPath} (${actual} != ${expected}).`);
  }

  const zip = new AdmZip(zipPath);
  const entries = zip.getEntries();
  const required = ["index.html", "view.php", "api/community.php"];
  for (const name of required) {
    if (!zip.getEntry(name)) fail(`Al zip web le falta ${name}.`);
  }
  const webDir = join(resourcesDir, "web");
  rmSync(webDir, { recursive: true, force: true });
  mkdirSync(webDir, { recursive: true });
  zip.extractAllTo(webDir, true);
  for (const name of required) {
    if (!existsSync(join(webDir, name))) fail(`No se extrajo ${name} del zip web.`);
  }
  const fileCount = entries.filter((entry) => !entry.isDirectory).length;
  console.log(
    `Web ${version}: ${fileCount} archivos extraídos del zip oficial (SHA-256 ${actual.slice(0, 12)}…).`,
  );
  return { zipPath, sha256: actual };
}

async function preparePhp(platformKey) {
  const runtime = PHP_RUNTIMES[platformKey];
  if (!runtime) {
    fail(`Plataforma no soportada: ${platformKey}. Soportadas: ${Object.keys(PHP_RUNTIMES).join(", ")}.`);
  }
  const archive = await ensureDownloaded(runtime);
  const phpDir = join(resourcesDir, "php");
  rmSync(phpDir, { recursive: true, force: true });
  mkdirSync(phpDir, { recursive: true });

  if (platformKey === "win32-x64") {
    const zip = new AdmZip(archive);
    const files = [
      ["php.exe", "php.exe"],
      ["php8.dll", "php8.dll"],
      ["ext/php_mbstring.dll", "ext/php_mbstring.dll"],
    ];
    for (const [entryName, destName] of files) {
      const entry = zip.getEntry(entryName);
      if (!entry) throw new Error(`Falta ${entryName} en ${runtime.file}.`);
      const target = join(phpDir, destName);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, entry.getData());
    }
    const systemRoot = process.env.SystemRoot || process.env.WINDIR || "C:\\Windows";
    const vcRuntime = join(systemRoot, "System32", "vcruntime140.dll");
    if (!existsSync(vcRuntime)) {
      fail(
        `No se encontró ${vcRuntime}. El runtime PHP oficial de Windows necesita VCRUNTIME140.dll; ` +
          "instálalo en el equipo de compilación (VC++ 2015-2022 x64) y vuelve a intentarlo.",
      );
    }
    copyFileSync(vcRuntime, join(phpDir, "vcruntime140.dll"));
  } else {
    const extractDir = join(resourcesDir, ".php-extract");
    rmSync(extractDir, { recursive: true, force: true });
    mkdirSync(extractDir, { recursive: true });
    const tar = spawnSync("tar", ["-xzf", archive, "-C", extractDir], { encoding: "utf8" });
    if (tar.status !== 0) {
      throw new Error(`tar falló al extraer ${runtime.file}: ${tar.stderr || tar.stdout || "sin detalle"}`);
    }
    const extracted = join(extractDir, "php");
    if (!existsSync(extracted)) throw new Error(`No se encontró el binario php en ${runtime.file}.`);
    copyFileSync(extracted, join(phpDir, "php"));
    chmodSync(join(phpDir, "php"), 0o755);
    rmSync(extractDir, { recursive: true, force: true });
  }

  copyFileSync(join(repoRoot, "server", "php-community.ini"), join(phpDir, "php.ini"));
  writeFileSync(
    join(phpDir, "SOURCE.txt"),
    [
      `PHP ${runtime.php} (${platformKey})`,
      `Origen: ${runtime.source}`,
      `SHA-256 del archivo: ${runtime.sha256}`,
      "Licencia PHP: ver resources/licenses/PHP-LICENSE.txt",
      "",
    ].join("\n"),
  );
  console.log(`PHP ${runtime.php}: runtime listo para ${platformKey}.`);
}

function copyLicenses() {
  const licensesDir = join(resourcesDir, "licenses");
  rmSync(licensesDir, { recursive: true, force: true });
  mkdirSync(licensesDir, { recursive: true });
  copyFileSync(join(repoRoot, "LICENSE"), join(licensesDir, "LICENSE"));
  copyFileSync(join(repoRoot, "NOTICE"), join(licensesDir, "NOTICE"));
  copyFileSync(join(desktopDir, "licenses", "PHP-LICENSE.txt"), join(licensesDir, "PHP-LICENSE.txt"));
}

async function main() {
  const { version } = parseArgs(process.argv.slice(2));
  const platformKey = `${process.platform}-${process.arch}`;
  mkdirSync(resourcesDir, { recursive: true });
  const web = extractWeb(version);
  await preparePhp(platformKey);
  copyLicenses();
  copyFileSync(join(repoRoot, "public", "app-icons", "icon-512.png"), join(resourcesDir, "icon.png"));
  console.log(`Recursos listos en ${resourcesDir} (web ${version}, ${platformKey}).`);
  console.log(`Web zip: ${web.zipPath}`);
}

main().catch((err) => fail(err && err.stack ? err.stack : String(err)));
