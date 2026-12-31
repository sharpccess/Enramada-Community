# Enramada Community — Softaculous package

Softaculous name: `enramada`

This folder is the custom Softaculous package (`/path/to/scripts/enramada/`). It contains:

- `info.xml` — package metadata: name, version, description, features, demo, site, support, space, license and language strings.
- `install.xml` + `install.php` + `install.js` — copy-and-install flow (type `<softinstall>`), with no database, accounts or visible form fields. The installer verifies the extracted files and makes `data/` and `data/maps/` writable (`0775`).
- `enramada.zip` — verbatim copy of `release/enramada-community-<version>.zip`. The ZIP contains the installable files at its root (no wrapper folder and no `softaculous/` directory).
- `fileindex.php` — top-level files and folders of the installed application, used by Softaculous when removing an installation.
- `upgrade.xml` + `upgrade.php` + `upgrade.js` — basic upgrade flow. Future releases only need `enramada.zip` and `<version>` in `info.xml` updated; `data/*` is excluded so saved maps are preserved.
- `images/` — logos derived from the official Enramada icon (`public/app-icons/icon-512.png`) and a 600×400 screenshot. The 160×160 logo is also available as `images/logo.png` and `logo.png` at the package root, matching the bare filename used by the `info.xml` overview image tag.

## Logo sizes required by the Softaculous documentation

| Package file | Format | Size | Softaculous destination |
| --- | --- | --- | --- |
| `images/enramada.png` (and `logo.png`) | PNG | 160×160 | `enduser/themes/default/images/topscripts/enramada.png` |
| `images/enramada-100x100.gif` | GIF | 100×100 | `enduser/themes/default/images/topscripts/<SID>__logo.gif` |
| `images/enramada-32x32.gif` | GIF | 32×32 | `enduser/themes/default/images/topscripts/32/<SID>__logo.gif` |
| `images/enramada-48x48.png` | PNG | 48×48 | `enduser/themes/default/images/topscripts/48/enramada.png` |
| `images/enramada-screenshot1-600x400.gif` | GIF | 600×400 | `enduser/themes/default/images/topscripts/screenshots/<SID>_screenshot1.gif` |

`<SID>` is the script ID assigned by Softaculous when the custom script is added.

## Updating the package for a new release

1. Copy the new release ZIP byte-for-byte to `softaculous/enramada.zip`.
2. Update `<version>` (and `<space>` if the uncompressed size changed) in `info.xml`.
3. Commit the folder. Do not modify `enramada.zip` after copying it.
