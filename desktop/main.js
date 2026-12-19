// 7Seven Креслярка для ПК: вікно, що відкриває сайт креслярки.
// Після першого запуску з інтернетом працює й без нього (кеш сайту).
const { app, BrowserWindow, shell, session, Menu } = require('electron');
const path = require('path');

const SITE = process.env.KRESLYARKA_URL || 'https://bohdanbazura25091-beep.github.io/7seven/';
const ORIGIN = new URL(SITE).origin;

if (!app.requestSingleInstanceLock()) { app.quit(); }

let win;
function create() {
  win = new BrowserWindow({
    width: 1280, height: 860, minWidth: 360, minHeight: 500,
    backgroundColor: '#000000', title: '7Seven Креслярка',
    icon: path.join(__dirname, 'icon.png'), autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, spellcheck: false }
  });
  Menu.setApplicationMenu(null);

  // Зовнішні посилання (Viber, Telegram, пошта, карти) — у звичайному браузері.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(ORIGIN + '/7seven/') || url === 'about:blank') return { action: 'allow' };
    shell.openExternal(url); return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (url.startsWith(ORIGIN) || url.startsWith('file:')) return;
    e.preventDefault(); shell.openExternal(url);
  });

  // Немає інтернету і ще нема кешу — показати сторінку «Спробувати ще».
  win.webContents.on('did-fail-load', (e, code, desc, url, isMain) => {
    if (isMain && code !== -3) win.loadFile(path.join(__dirname, 'offline.html'));
  });

  // F5 — оновити, F11 — на весь екран, F12 — інструменти розробника.
  win.webContents.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return;
    if (i.key === 'F5') { win.loadURL(SITE); e.preventDefault(); }
    else if (i.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    else if (i.key === 'F12') { win.webContents.toggleDevTools(); e.preventDefault(); }
  });

  // Програма вже встановлена — кнопка «Встановити» з сайту не потрібна.
  win.webContents.on('did-finish-load', () => { win.webContents.insertCSS('#inst{display:none!important}').catch(() => {}); });

  win.loadURL(SITE);
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  // Мікрофон і камера (фото, диктовка) — тільки для сайту креслярки.
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb, d) => {
    cb((d.requestingUrl || '').startsWith(ORIGIN));
  });
  create();
});
app.on('window-all-closed', () => app.quit());
