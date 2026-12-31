'use strict';

const { app, BrowserWindow, Menu, dialog, session, shell } = require('electron');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

const APP_NAME = 'Enramada Community';
const IS_WINDOWS = process.platform === 'win32';
const IS_MAC = process.platform === 'darwin';

app.setName(APP_NAME);

function resolveAppDataRoot() {
  if (IS_WINDOWS) return process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  if (IS_MAC) return path.join(os.homedir(), 'Library', 'Application Support');
  return process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
}

const USER_DATA_DIR = path.join(resolveAppDataRoot(), APP_NAME);
const DATA_DIR = path.join(USER_DATA_DIR, 'data');
const LOG_DIR = path.join(USER_DATA_DIR, 'logs');
app.setPath('userData', USER_DATA_DIR);

// Sin telemetría ni tráfico de fondo de Chromium; la app solo habla con su PHP local.
for (const flag of [
  'disable-background-networking',
  'disable-component-update',
  'disable-domain-reliability',
  'disable-sync',
  'no-pings',
  'disable-breakpad',
]) {
  app.commandLine.appendSwitch(flag);
}
if (process.env.ENRAMADA_DESKTOP_DEBUG_PORT) {
  app.commandLine.appendSwitch('remote-debugging-port', String(process.env.ENRAMADA_DESKTOP_DEBUG_PORT));
}

let logStream = null;
let phpProcess = null;
let phpPort = null;
let phpStarted = false;
let mainWindow = null;
let isQuitting = false;
let recentPhpOutput = [];

function initLogs() {
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true });
    try {
      const logFile = path.join(LOG_DIR, 'desktop.log');
      if (fs.existsSync(logFile) && fs.statSync(logFile).size > 2 * 1024 * 1024) {
        fs.renameSync(logFile, `${logFile}.old`);
      }
    } catch {
      // La rotación del log no debe impedir el arranque.
    }
    logStream = fs.createWriteStream(path.join(LOG_DIR, 'desktop.log'), { flags: 'a' });
  } catch {
    logStream = null;
  }
}

function log(message) {
  const line = `[${new Date().toISOString()}] ${message}`;
  try {
    if (logStream) logStream.write(`${line}\n`);
  } catch {
    // Ignorar errores de log.
  }
}

function resourceRoot() {
  return app.isPackaged ? process.resourcesPath : path.join(__dirname, 'resources');
}

function webRoot() {
  return path.join(resourceRoot(), 'web');
}

function phpRoot() {
  return path.join(resourceRoot(), 'php');
}

function phpBinary() {
  return path.join(phpRoot(), IS_WINDOWS ? 'php.exe' : 'php');
}

function showFatalError(title, message) {
  log(`ERROR: ${title}: ${message}`);
  try {
    dialog.showErrorBox(title, message);
  } catch {
    // Si ni siquiera hay diálogo disponible, salir igualmente.
  }
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      server.close((err) => (err ? reject(err) : resolve(address.port)));
    });
  });
}

function startPhpServer() {
  const binary = phpBinary();
  const iniFile = path.join(phpRoot(), 'php.ini');
  const docRoot = webRoot();
  if (!fs.existsSync(binary)) throw new Error(`Falta el runtime PHP: ${binary}`);
  if (!fs.existsSync(iniFile)) throw new Error(`Falta la configuración PHP: ${iniFile}`);
  if (!fs.existsSync(path.join(docRoot, 'index.html'))) {
    throw new Error(`Falta la aplicación web extraída: ${docRoot}`);
  }

  fs.mkdirSync(path.join(DATA_DIR, 'maps'), { recursive: true });
  fs.accessSync(DATA_DIR, fs.constants.W_OK);

  return getFreePort().then((port) => {
    const args = [
      '-c',
      iniFile,
      '-d',
      'log_errors=1',
      '-d',
      'display_errors=0',
      '-d',
      `error_log=${path.join(LOG_DIR, 'php-error.log')}`,
    ];
    if (IS_WINDOWS) {
      args.push('-d', `extension_dir=${path.join(phpRoot(), 'ext')}`, '-d', 'extension=mbstring');
    }
    args.push('-S', `127.0.0.1:${port}`, '-t', docRoot);

    recentPhpOutput = [];
    log(`Iniciando PHP local en 127.0.0.1:${port} (datos: ${DATA_DIR})`);

    const child = spawn(binary, args, {
      cwd: docRoot,
      env: { ...process.env, ENRAMADA_DATA_DIR: DATA_DIR },
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    phpProcess = child;
    phpPort = port;
    phpStarted = false;

    const appendOutput = (chunk) => {
      const text = chunk.toString('utf8');
      for (const line of text.split(/\r?\n/)) {
        if (!line) continue;
        recentPhpOutput.push(line);
        if (recentPhpOutput.length > 80) recentPhpOutput.shift();
        log(`[php] ${line}`);
      }
    };
    child.stdout.on('data', appendOutput);
    child.stderr.on('data', appendOutput);

    child.on('error', (err) => {
      log(`PHP spawn error: ${err.message}`);
    });

    child.on('exit', (code, signal) => {
      const wasCurrent = phpProcess === child;
      if (wasCurrent) {
        phpProcess = null;
        phpPort = null;
      }
      if (isQuitting) return;
      log(`PHP local terminó (código ${code === null ? '—' : code}, señal ${signal || '—'})`);
      if (wasCurrent && phpStarted) {
        const tail = recentPhpOutput.slice(-8).join('\n');
        showFatalError(
          APP_NAME,
          `El servidor local de PHP se detuvo inesperadamente. Cierra y vuelve a abrir la aplicación.${
            tail ? `\n\n${tail}` : ''
          }`,
        );
      }
    });

    return waitForServer(port, child).then(() => {
      phpStarted = true;
      return port;
    });
  });
}

function waitForServer(port, child, timeoutMs = 20000) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const startedAt = Date.now();
    const finish = (err) => {
      if (settled) return;
      settled = true;
      child.removeListener('exit', onChildExit);
      child.removeListener('error', onChildExit);
      if (err) reject(err);
      else resolve();
    };
    const onChildExit = () => {
      finish(new Error('El servidor PHP local se cerró antes de terminar de iniciar.'));
    };
    child.once('exit', onChildExit);
    child.once('error', onChildExit);

    const attempt = () => {
      if (settled) return;
      if (Date.now() - startedAt > timeoutMs) {
        finish(new Error('El servidor PHP local no respondió a tiempo.'));
        return;
      }
      let retried = false;
      const retry = () => {
        if (retried || settled) return;
        retried = true;
        setTimeout(attempt, 150);
      };
      const req = http.get(
        {
          host: '127.0.0.1',
          port,
          path: '/api/community.php?action=list',
          timeout: 1500,
        },
        (res) => {
          res.resume();
          if (res.statusCode === 200) finish(null);
          else retry();
        },
      );
      req.on('error', retry);
      req.on('timeout', () => req.destroy());
    };
    attempt();
  });
}

function stopPhpServer() {
  const child = phpProcess;
  phpProcess = null;
  phpPort = null;
  phpStarted = false;
  if (!child) return;
  try {
    if (child.exitCode === null) child.kill();
  } catch {
    // Ya terminó.
  }
}

function isLocalAppUrl(url) {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'http:' &&
      parsed.hostname === '127.0.0.1' &&
      phpPort !== null &&
      parsed.port === String(phpPort)
    );
  } catch {
    return false;
  }
}

function openExternalSafely(url) {
  try {
    const parsed = new URL(url);
    if (!['http:', 'https:', 'mailto:'].includes(parsed.protocol)) return;
    shell.openExternal(url).catch((err) => log(`No se pudo abrir enlace externo: ${err.message}`));
  } catch {
    // URL inválida: ignorar.
  }
}

function setupNavigationSecurity() {
  app.on('web-contents-created', (_event, contents) => {
    contents.setWindowOpenHandler(({ url }) => {
      if (isLocalAppUrl(url)) {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            width: 1280,
            height: 860,
            minWidth: 800,
            minHeight: 600,
            autoHideMenuBar: !IS_MAC,
            backgroundColor: '#100a28',
            webPreferences: {
              contextIsolation: true,
              nodeIntegration: false,
              sandbox: true,
              spellcheck: false,
            },
          },
        };
      }
      openExternalSafely(url);
      return { action: 'deny' };
    });

    contents.on('will-navigate', (event, url) => {
      if (!isLocalAppUrl(url)) {
        event.preventDefault();
        openExternalSafely(url);
      }
    });
  });
}

function setupMenu() {
  const template = [
    ...(IS_MAC ? [{ role: 'appMenu' }] : []),
    { role: 'fileMenu' },
    { role: 'editMenu' },
    { role: 'viewMenu' },
    { role: 'windowMenu' },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function setupDownloads() {
  session.defaultSession.on('will-download', (event, item) => {
    const filename = utilsSafeFilename(item.getFilename() || 'descarga');
    const ext = path.extname(filename).toLowerCase();
    let filters;
    if (ext === '.png') filters = [{ name: 'Imagen PNG', extensions: ['png'] }];
    else if (ext === '.enramada') filters = [{ name: 'Mapa Enramada', extensions: ['enramada'] }];

    let savePath = null;
    if (process.env.ENRAMADA_DESKTOP_DOWNLOAD_DIR) {
      try {
        fs.mkdirSync(process.env.ENRAMADA_DESKTOP_DOWNLOAD_DIR, { recursive: true });
        savePath = path.join(process.env.ENRAMADA_DESKTOP_DOWNLOAD_DIR, filename);
      } catch (err) {
        log(`No se pudo preparar carpeta de descarga: ${err.message}`);
      }
    }
    if (!savePath) {
      let downloads = os.homedir();
      try {
        downloads = app.getPath('downloads');
      } catch {
        // Usar carpeta personal.
      }
      const options = {
        title: 'Guardar archivo',
        defaultPath: path.join(downloads, filename),
        buttonLabel: 'Guardar',
        ...(filters ? { filters } : {}),
      };
      const chosen =
        mainWindow && !mainWindow.isDestroyed()
          ? dialog.showSaveDialogSync(mainWindow, options)
          : dialog.showSaveDialogSync(options);
      if (!chosen) {
        item.cancel();
        return;
      }
      savePath = chosen;
      if (ext && path.extname(savePath).toLowerCase() !== ext) savePath += ext;
    }

    item.setSavePath(savePath);
    item.once('done', (_doneEvent, state) => {
      log(`Descarga ${filename}: ${state} -> ${savePath}`);
    });
  });
}

function utilsSafeFilename(name) {
  const cleaned = String(name).replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim();
  return cleaned || 'descarga';
}

function createWindow(baseUrl) {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 640,
    show: false,
    title: APP_NAME,
    backgroundColor: '#100a28',
    autoHideMenuBar: !IS_MAC,
    icon: path.join(resourceRoot(), 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      webviewTag: false,
    },
  });
  mainWindow = win;

  win.once('ready-to-show', () => {
    if (!win.isDestroyed()) win.show();
  });
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null;
  });
  win.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    log(`did-fail-load ${errorCode} ${errorDescription} ${validatedURL}`);
    if (!win.isDestroyed()) win.destroy();
    showFatalError(
      `${APP_NAME} no pudo abrir la interfaz`,
      `${errorDescription} (${errorCode})\n${validatedURL}`,
    );
    app.quit();
  });

  win.loadURL(`${baseUrl}/`);
  return win;
}

async function startApp() {
  initLogs();
  log(`Iniciando ${APP_NAME} ${app.getVersion()} (Electron ${process.versions.electron}, ${process.platform}-${process.arch})`);
  setupMenu();
  setupDownloads();

  let port;
  try {
    port = await startPhpServer();
  } catch (err) {
    stopPhpServer();
    const tail = recentPhpOutput.slice(-12).join('\n');
    const details = [
      err && err.message ? err.message : String(err),
      `Carpeta de datos: ${DATA_DIR}`,
      tail ? `Salida de PHP:\n${tail}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');
    showFatalError(`${APP_NAME} no pudo iniciar`, details);
    app.quit();
    return;
  }

  createWindow(`http://127.0.0.1:${port}`);
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  setupNavigationSecurity();

  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(startApp).catch((err) => {
    showFatalError(`${APP_NAME} no pudo iniciar`, err && err.message ? err.message : String(err));
    app.quit();
  });

  app.on('activate', async () => {
    if (BrowserWindow.getAllWindows().length > 0) return;
    if (phpPort === null) {
      try {
        phpPort = await startPhpServer();
      } catch (err) {
        showFatalError(`${APP_NAME} no pudo iniciar`, err && err.message ? err.message : String(err));
        app.quit();
        return;
      }
    }
    createWindow(`http://127.0.0.1:${phpPort}`);
  });

  app.on('window-all-closed', () => {
    if (!IS_MAC) app.quit();
  });

  app.on('before-quit', () => {
    isQuitting = true;
    stopPhpServer();
  });

  process.on('exit', () => {
    isQuitting = true;
    stopPhpServer();
  });
}
