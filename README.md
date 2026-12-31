# Enramada Community Edition

**Editor completo de mapas mentales orgánicos vivos, gratis y de código abierto para instalar en tu propio servidor.** Sin cuentas, sin nube ajena: tus mapas viven en tu casa.

![Portada de Enramada Community](docs/screenshots/01-home.png)

![Editor de Enramada Community](docs/screenshots/02-editor.png)

![Vista de solo lectura](docs/screenshots/03-view.png)

> Versión `0.84.4` · Licencia GNU AGPLv3 (`AGPL-3.0-only`) · [Versión en línea de Enramada](https://enramada.tropikalstudio.com/)

---

## Qué es

Enramada Community es la edición local y open source de **Enramada**. Incluye el editor visual completo para crear mapas mentales animados y guardarlos **solo en el servidor donde la instales**:

- Temas, fondos vivos, estilos de nodo y de nexo, trazados y disposiciones (Automática, Derecha, Radial, Libre…).
- TextArt, SmartArt (fichas, actividades interactivas con imagen, quiz…), Tablero analítico, efectos y estilos clásicos.
- Imágenes en nodos, iconos ilustrados (biblioteca incluida), notas ricas, contenido de nodo (texto, tablas, KPIs, tareas, presupuestos, quizzes…), relaciones y organización por arrastre.
- Guardar y abrir en **este servidor** (archivos `.enramada` en `data/maps/`, sin base de datos).
- Descargar y cargar archivos `.enramada` para llevarlos entre instalaciones.
- **Publicar / Compartir** cualquier mapa guardado: la acción visible en la lista de mapas y en el editor guarda el mapa en tu servidor y abre un diálogo con su liga pública de solo lectura (`view.php?id=…`) y el botón «Copiar liga». Sin cuentas y sin nube de Tropikal.
- **Vista de solo lectura** de cada mapa en tu propio servidor (`view.php?id=…`), con el pie «Hecho con Enramada», el botón «Abrir en Enramada» y la línea visible «Versión completa en línea: video, documentos, PowerPoint, narración y colaboración → enramada.tropikalstudio.com».
- **Exportación PNG** con la banda y marca de Enramada (única exportación incluida en Community).
- 11 idiomas (es, en, pt, fr, de, ko, zh, ja, it, id, vi).

## Lo que NO incluye (y no viaja en este repo)

La edición Community no contiene código ni interfaces de:

- registro, inicio de sesión o cuentas de usuario;
- guardado en la nube de Tropikal (no hay opción ni llamada de nube; tus mapas nunca se suben a servidores de Tropikal por sí solos);
- colaboración en vivo / salas;
- el modo Presentar (la reproducción a pantalla completa queda exclusiva de la versión en línea);
- exportación de vídeo o MP4;
- generación de documentos, PDF, HTML/sitio, Markdown, OPML o KillerPoint;
- exportación a PowerPoint o importación de PowerPoint;
- narración, voz, audio del mapa o música;
- planes, pagos o suscripciones;
- los MCP públicos/en línea de Enramada;
- telemetría o llamadas ocultas. Solo hay una comprobación manual de actualizaciones (enlace a Releases, `Acerca de`).

## Diferencia con la versión en línea

La Community trae **el editor visual completo**. La [versión en línea](https://enramada.tropikalstudio.com/) agrega comodidades que necesitan servidores de Tropikal: guardado en la nube y Mis Proyectos, colaboración en vivo, vídeo/MP4, documentos, PowerPoint, narración, cuentas/planes y los MCP para agentes. El formato `.enramada` es 100 % compatible en ambos sentidos.

## Instalación en un paso

### Opción A — Subir el zip a tu hosting PHP

1. Descarga [`release/enramada-community-0.84.4.zip`](release/enramada-community-0.84.4.zip) (también como Release en GitHub).
2. Descomprime el contenido en la carpeta pública de tu hosting PHP (por ejemplo `public_html/`). **No hace falta compilar ni instalar dependencias.**
3. Abre tu URL. Listo: crea un mapa, guarda, cierra y vuelve a entrar; sigue ahí.

Requisitos: PHP 7.4 o superior (probado en PHP 8.x), extensión JSON estándar y escritura en la carpeta `data/` (`chmod -R 775 data` o `777` según tu hosting). No necesita base de datos.
En el zip, `data/.htaccess` bloquea el acceso web directo a los mapas en Apache; en Nginx añade `location ^~ /data/ { deny all; return 404; }`.

### Opción B — Docker (un solo comando)

```bash
docker compose up --build -d
```

Abre [http://localhost:8080](http://localhost:8080). Los mapas se guardan en el volumen `enramada-data` y persisten al reiniciar el contenedor.

Alternativa sin Compose:

```bash
docker build -t enramada-community . && docker run -d --name enramada-community -p 8080:80 -v enramada-data:/var/lib/enramada enramada-community
```

## Puente con la versión en línea

- En cada mapa y en su vista de solo lectura hay un botón **«Abrir en Enramada ↗»** que lleva a la versión en línea con el mapa importado (o a la página de importación `https://enramada.tropikalstudio.com/importar/?from=community` si el mapa es muy grande).
- El diálogo de **Publicar / Compartir** y la vista de solo lectura muestran, sin buscarla, la línea **«Versión completa en línea: video, documentos, PowerPoint, narración y colaboración → enramada.tropikalstudio.com»**, que lleva a la versión completa en línea con el mapa.
- Todas las vistas de solo lectura muestran el pie permanente **«Hecho con Enramada»** enlazado a la versión en línea. En Community no se puede quitar.
- Puedes descargar un `.enramada` de esta instalación, llevarlo a otra o abrirlo en la versión en línea: se abre idéntico.

## Desarrollo local

```bash
npm install
npm run dev      # servidor de desarrollo Vite
npm run build    # compila en dist/ y copia PHP + assets (carpeta lista para subir)
```

El build usa Vite + React + TypeScript. La app se sirve como archivos estáticos más dos archivos PHP (`api/community.php` y `view.php`).

Para probar el build sin Apache:

```bash
npm run build
php -S 127.0.0.1:8080 -t dist
```

## Estructura del repo

- `src/` — código de la app Community (editor, núcleo visual, componentes e i18n saneado).
- `public/` — fuentes, iconos y catálogos estáticos (con sus licencias).
- `server/` — `api/community.php` (guardar/leer/borrar `.enramada` en disco), `view.php` (vista de solo lectura) y `.htaccess` de protección.
- `dist/` — copia compilada lista para subir al hosting (incluye PHP y estáticos).
- `release/` — zip de instalación de esta versión.
- `Dockerfile`, `docker-compose.yml` — vía Docker de un solo comando.
- `LICENSE`, `NOTICE` — licencia AGPLv3 y avisos de marca/terceros.

## Licencia, marca y soporte

- **Código:** GNU Affero General Public License v3.0 only (`AGPL-3.0-only`). Texto completo en [LICENSE](LICENSE). Si ejecutas una versión modificada como servicio de red, la sección 13 exige ofrecer el código fuente correspondiente a tus usuarios.
- **Marca:** el código es libre, pero el nombre y el logo «Enramada» / «Tropikal Enramada» / «Tropikal Studio» son marcas de Tropikal Studio. Los forks deben usar otro nombre y no implicar respaldo. Conserva visible el pie «Hecho con Enramada» en las vistas de solo lectura.
- **Soporte:** se entrega tal cual, sin garantía. El soporte y los errores se atienden únicamente a través de los issues del repositorio: https://github.com/sharpccess/enramada-community/issues
- **Actualizaciones:** no hay autoactualización ni llamadas de telemetría; consulta manualmente [Releases](https://github.com/sharpccess/enramada-community/releases).

---

## English summary

**Enramada Community** is the free, open-source, self-hosted edition of [Enramada](https://enramada.tropikalstudio.com/): the full visual editor for living organic mind maps, with maps stored only on your own server (`.enramada` files in `data/maps/`, no database, no accounts, no external cloud, no telemetry).

- **Included:** full visual editor (themes, living backgrounds, TextArt, SmartArt, boards, effects, node images, bundled icon library, rich notes, node content, relationships), server-side save/open, **Publish / Share** with a copyable public read-only link on your own server, download/load `.enramada`, read-only view on your server, PNG export with Enramada brand band, and the “Made with Enramada” / “Open in Enramada” bridge to the online edition. The share dialog and read-only view visibly link to the full online version (video, documents, PowerPoint, narration and collaboration).
- **Not included (absent from this repo):** accounts/login, Tropikal cloud storage, Present mode (full-screen presentation is online-only), live collaboration, video/MP4 export, document/PDF/HTML/Markdown/OPML/KillerPoint generation, PowerPoint import/export, narration/audio/music, plans/payments, Tropikal MCP servers, telemetry.

**One-step install:** upload and extract `release/enramada-community-0.84.4.zip` into any PHP 7.4+ hosting with a writable `data/` directory; or run `docker compose up --build -d` and open http://localhost:8080. The `.enramada` format is fully compatible with the online edition.

**License:** GNU AGPLv3 only (`AGPL-3.0-only`, see [LICENSE](LICENSE)). The name and logo “Enramada” are trademarks of Tropikal Studio; forks must use another name. Keep the “Hecho con Enramada” footer in read-only views. Provided as-is without warranty; support via repository issues only.
