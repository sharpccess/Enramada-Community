**English** · [Español](README.es.md)

# Enramada Community Edition

**The complete editor for living organic mind maps, free and open source, to install on your own server.** No accounts, no external cloud: your maps live at home.

![Enramada Community home](docs/screenshots/01-home.png)

![Enramada Community editor](docs/screenshots/02-editor.png)

![Read-only view](docs/screenshots/03-view.png)

> Version `0.84.4` · GNU AGPLv3 license (`AGPL-3.0-only`) · [Enramada online version](https://enramada.tropikalstudio.com/)

---

## What it is

Enramada Community is the local, open-source edition of **Enramada**. It includes the full visual editor to create animated mind maps and save them **only on the server where you install it**:

- Themes, living backgrounds, node and link styles, routes and layouts (Auto, Right, Radial, Free…).
- TextArt, SmartArt (cards, interactive activities with images, quizzes…), analytical Board, effects and classic styles.
- Images on nodes, illustrated icons (library included), rich notes, node content (text, tables, KPIs, tasks, budgets, quizzes…), relationships and drag-and-drop organization.
- Save and open on **this server** (`.enramada` files in `data/maps/`, no database).
- Download and load `.enramada` files to move them between installations.
- **Publish / Share** any saved map: the visible action in the map list and in the editor saves the map on your server and opens a dialog with its public read-only link (`view.php?id=…`) and the **Copy link** button. No accounts and no Tropikal cloud.
- **Read-only view** of each map on your own server (`view.php?id=…`), with the permanent **«Hecho con Enramada»** footer, the **Open in Enramada** button and the visible line **«Versión completa en línea: video, documentos, PowerPoint, narración y colaboración → enramada.tropikalstudio.com»**.
- **PNG export** with the Enramada brand band and mark (the only export included in Community).
- 11 languages (es, en, pt, fr, de, ko, zh, ja, it, id, vi).

## What it does NOT include (and does not ship in this repo)

The Community edition contains no code or interfaces for:

- registration, sign-in or user accounts;
- Tropikal cloud storage (there is no cloud option or call; your maps are never uploaded to Tropikal servers on their own);
- live collaboration / rooms;
- Present mode (full-screen presentation is exclusive to the online version);
- video or MP4 export;
- document, PDF, HTML/site, Markdown, OPML or KillerPoint generation;
- PowerPoint export or PowerPoint import;
- narration, voice, map audio or music;
- plans, payments or subscriptions;
- Enramada's public/online MCP servers;
- telemetry or hidden calls. The only network check is a manual update link (Releases link, `About`).

## Difference from the online version

Community brings **the full visual editor**. The [online version](https://enramada.tropikalstudio.com/) adds conveniences that need Tropikal's servers: cloud storage and My Projects, live collaboration, video/MP4, documents, PowerPoint, narration, accounts/plans and the MCP servers for agents. The `.enramada` format is 100% compatible both ways.

## One-step installation

### Option A — Upload the zip to your PHP hosting

1. Download [`release/enramada-community-0.84.4.zip`](release/enramada-community-0.84.4.zip) (also available as a GitHub Release).
2. Extract the contents into the public folder of your PHP hosting (for example `public_html/`). **No build step or dependency installation is required.**
3. Open your URL. Done: create a map, save, close and come back; it is still there.

Requirements: PHP 7.4 or newer (tested on PHP 8.x), standard JSON extension and a writable `data/` folder (`chmod -R 775 data` or `777` depending on your hosting). No database needed.
In the zip, `data/.htaccess` blocks direct web access to maps on Apache; on Nginx add `location ^~ /data/ { deny all; return 404; }`.

### Option B — Docker (one command)

```bash
docker compose up --build -d
```

Open [http://localhost:8080](http://localhost:8080). Maps are stored in the `enramada-data` volume and persist across container restarts.

Alternative without Compose:

```bash
docker build -t enramada-community . && docker run -d --name enramada-community -p 8080:80 -v enramada-data:/var/lib/enramada enramada-community
```

## Desktop version

The desktop app is **the same Community code, unmodified**: it serves the exact `release/enramada-community-0.84.4.zip` application locally with a bundled PHP runtime in a native window. No accounts, no telemetry and no calls to Tropikal servers; it works 100% offline (create, edit, save, reopen and export PNG with the Enramada band).

Download the installers from [GitHub Releases](https://github.com/sharpccess/enramada-community/releases) (version `0.84.4`), next to the web zip and its `.sha256`:

| System | Asset | Notes |
| --- | --- | --- |
| **Windows 10/11 x64** | `Enramada-Community-0.84.4-windows-x64.exe` | Standard installer (recommended). Unsigned — see SmartScreen note below. |
| **Linux x64** | `Enramada-Community-0.84.4-linux-x86_64.AppImage` or `Enramada-Community-0.84.4-linux-amd64.deb` | Executable AppImage or Debian/Ubuntu package. |
| **macOS (experimental)** | `Enramada-Community-0.84.4-macos-<arch>-experimental.dmg` | **Not a recommended download yet:** unsigned and not notarized by Apple (no Apple Developer certificate yet), so Gatekeeper blocks it. |

Every installer has a `.sha256` file with the same name. Verify it before installing: on Windows `certutil -hashfile <file> SHA256` (or `Get-FileHash <file> -Algorithm SHA256`), on Linux/macOS `sha256sum -c <file>.sha256`.

### Install per system

- **Windows:** double-click the `.exe`, choose the installation folder and finish; it creates a Start menu shortcut and desktop shortcut and installs per user (no administrator rights required).
  - **SmartScreen (unsigned build):** Windows may show *«Windows protected your PC»*. Only if you downloaded the file from the official Releases page and its SHA-256 matches the `.sha256` file, click **More info → Run anyway**. There is no code-signing certificate yet; this warning is expected.
- **Linux:** run the AppImage (`chmod +x Enramada-Community-0.84.4-linux-x86_64.AppImage` then execute it) or install the `.deb` (`sudo apt install ./Enramada-Community-0.84.4-linux-amd64.deb`). Both x64 only.
- **macOS:** the `.dmg` is published only as an experimental artifact. It is not recommended until it can be signed and notarized with an Apple Developer certificate.

### Where your maps live

Maps are stored **in the user data folder**, separate from the executable, as `.enramada` files in `data/maps/`:

- **Windows:** `%APPDATA%\Enramada Community\data\maps\` (usually `C:\Users\<you>\AppData\Roaming\Enramada Community\data\maps\`)
- **Linux:** `~/.config/Enramada Community/data/maps/`
- **macOS:** `~/Library/Application Support/Enramada Community/data/maps/`

Logs (if you need to report a problem) are in `logs/` inside the same folder. Uninstalling the app **does not delete** this folder or your maps; installing a new version or reinstalling reuses it, so your maps are still there. You can also move maps with **Download .enramada** / **Load .enramada file** and the `.enramada` format stays compatible with the web and online versions.

### Updates

There is no auto-updater and no background network traffic. To update, download the new version's installer from [Releases](https://github.com/sharpccess/enramada-community/releases) and install it over the current one; your maps in the user data folder are preserved. External links (full online version, source code, About) open in your default browser only when you click them.

## Bridge to the online version

- On every map and in its read-only view there is an **«Open in Enramada ↗»** button that opens the online version with the map imported (or the import page `https://enramada.tropikalstudio.com/importar/?from=community` if the map is too large).
- The **Publish / Share** dialog and the read-only view show, without having to look for it, the line **«Versión completa en línea: video, documentos, PowerPoint, narración y colaboración → enramada.tropikalstudio.com»**, which links to the full online version with the map.
- Every read-only view shows the permanent **«Hecho con Enramada»** footer linked to the online version. It cannot be removed in Community.
- You can download an `.enramada` from this installation, move it to another one or open it in the online version: it opens identically.

## Local development

```bash
npm install
npm run dev      # Vite development server
npm run build    # builds into dist/ and copies PHP + assets (ready-to-upload folder)
```

The build uses Vite + React + TypeScript. The app is served as static files plus two PHP files (`api/community.php` and `view.php`).

To test the build without Apache:

```bash
npm run build
php -S 127.0.0.1:8080 -t dist
```

Desktop shell (Electron + bundled PHP) lives in `desktop/` and does not modify Community web code. It packages the exact release zip (verified against its `.sha256`) and a pinned PHP runtime:

```bash
cd desktop
npm ci
npm start            # runs the desktop shell locally
npm run build:win    # Windows x64 NSIS installer -> desktop/release/
npm run build:linux  # Linux x64 AppImage + .deb (on Linux)
npm run build:mac    # experimental macOS .dmg (on macOS)
```

The GitHub Actions workflow `.github/workflows/desktop-release.yml` builds Windows, Linux and macOS installers on release tags and attaches them with their `.sha256` files to the same GitHub Release, alongside the web zip and its `.sha256`.

## Repository structure

- `src/` — Community app code (editor, visual core, components and sanitized i18n).
- `public/` — fonts, icons and static catalogs (with their licenses).
- `server/` — `api/community.php` (save/read/delete `.enramada` on disk), `view.php` (read-only view) and protective `.htaccess`.
- `dist/` — compiled copy ready to upload to hosting (includes PHP and static assets).
- `release/` — installation zip for this version.
- `desktop/` — desktop shell (Electron + bundled PHP runtime) and packaging scripts; it consumes `release/` without changing web code.
- `.github/workflows/desktop-release.yml` — CI that builds desktop installers on release tags and attaches them to the same Release.
- `Dockerfile`, `docker-compose.yml` — one-command Docker route.
- `LICENSE`, `NOTICE` — AGPLv3 license and trademark/third-party notices.

## License, trademark and support

- **Code:** GNU Affero General Public License v3.0 only (`AGPL-3.0-only`). Full text in [LICENSE](LICENSE). If you run a modified version as a network service, section 13 requires you to offer the corresponding source code to your users.
- **Trademark:** the code is free, but the name and logo «Enramada» / «Tropikal Enramada» / «Tropikal Studio» are trademarks of Tropikal Studio. Forks must use another name and must not imply endorsement. Keep the «Hecho con Enramada» footer visible in read-only views.
- **Support:** provided as-is, without warranty. Support and bugs are handled only through the repository issues: https://github.com/sharpccess/enramada-community/issues
- **Contact (business, press & education):** [enramada.tropikalstudio.com/contacto](https://enramada.tropikalstudio.com/contacto/)
- **Updates:** no auto-update or telemetry calls; check [Releases](https://github.com/sharpccess/enramada-community/releases) manually.
- **Desktop third-party runtime:** the desktop installers bundle the unmodified Community web zip plus a PHP runtime (PHP License 3.01, see [desktop/licenses/PHP-LICENSE.txt](desktop/licenses/PHP-LICENSE.txt)); Electron/Chromium licenses are included with the installed app.
