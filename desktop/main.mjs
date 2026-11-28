import { app, Menu, protocol, session, shell } from 'electron';
import { fileURLToPath } from 'node:url';
import { GAME_SCHEME, GAME_URL, isGameUrl, serveGame } from './protocol.mjs';
import displayWindow from '../resources/app/display-window.cjs';

const gameName = 'Shadow Mandate 2040';
app.setName(gameName);
app.setAppUserModelId('com.jfeffe.shadowmandate2040');

protocol.registerSchemesAsPrivileged([{
  scheme: GAME_SCHEME,
  privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
}]);

function allowClipboardWrite(webContents, permission, origin) {
  return permission === 'clipboard-sanitized-write'
    && isGameUrl(origin)
    && isGameUrl(webContents?.getURL());
}

let display;
async function createWindow() {
  display = displayWindow.createDisplayWindow({
    title: gameName,
    minWidth: 760,
    minHeight: 520,
    profile: app.getPath('userData'),
    isGameFrame: url => isGameUrl(url) && new URL(url).pathname === '/',
    webPreferences: {
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      preload: fileURLToPath(new URL('./preload.cjs', import.meta.url)),
    },
  });

  const { contents } = display;
  contents.on('will-navigate', (event, url) => {
    if (!isGameUrl(url)) event.preventDefault();
  });
  contents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://github.com/JFeffe/Sigma2040/compare/')) {
      void shell.openExternal(url).catch(() => {});
    }
    return { action: 'deny' };
  });
  await contents.loadURL(GAME_URL);
  display.show();
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const window = display?.window;
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    protocol.handle(GAME_SCHEME, serveGame);
    session.defaultSession.setPermissionCheckHandler(allowClipboardWrite);
    session.defaultSession.setPermissionRequestHandler((contents, permission, callback, details) => {
      callback(allowClipboardWrite(contents, permission, details.requestingUrl));
    });
    return createWindow();
  }).catch(error => {
    console.error(error);
    app.quit();
  });
  app.on('window-all-closed', () => app.quit());
}
