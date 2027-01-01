import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");

if (!existsSync(join(dist, "index.html"))) {
  console.error("Falta dist/index.html: ejecuta antes `vite build`.");
  process.exit(1);
}

function copyServerFile(from, to) {
  const src = join(root, "server", from);
  const dst = join(dist, to);
  if (!existsSync(src)) {
    console.error(`Falta server/${from}`);
    process.exit(1);
  }
  mkdirSync(dirname(dst), { recursive: true });
  copyFileSync(src, dst);
}

copyServerFile("api/community.php", "api/community.php");
copyServerFile("view.php", "view.php");
copyServerFile("escaparate.php", "escaparate.php");
copyServerFile(".htaccess", ".htaccess");
copyServerFile("data/.htaccess", "data/.htaccess");

const mapsDir = join(dist, "data", "maps");
mkdirSync(mapsDir, { recursive: true });
writeFileSync(join(mapsDir, ".gitkeep"), "", "utf8");
writeFileSync(
  join(dist, "data", ".htaccess"),
  "# Bloquea el acceso web directo a los mapas guardados\n<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Order allow,deny\n  Deny from all\n</IfModule>\n",
  "utf8",
);

console.log("dist listo para subir a hosting PHP o servir con Docker:");
console.log("  index.html, assets/, fonts/, app-icons/, iconos/, .htaccess, view.php, escaparate.php, api/community.php, data/");
