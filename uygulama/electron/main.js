// PC app: shows the game from the files packed inside the app, through a safe app:// address
// (the game loads its code as modules, which a plain file:// page cannot do).
const { app, BrowserWindow, protocol, net, shell } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
]);

const www = path.join(__dirname, '..', 'www');

function pencere() {
  const w = new BrowserWindow({
    width: 1280, height: 800, minWidth: 800, minHeight: 500,
    backgroundColor: '#0d1a26', autoHideMenuBar: true, title: 'Dört Cephe',
    icon: path.join(__dirname, '..', 'simge.png'),
    webPreferences: { contextIsolation: true, sandbox: true }
  });
  w.removeMenu();
  // links to other sites (licence pages) open in the normal browser
  w.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  w.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); shell.openExternal(url); } });
  // F11 full screen
  w.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') { w.setFullScreen(!w.isFullScreen()); e.preventDefault(); } });
  w.loadURL('app://oyun/dort-cephe/index.html');
}

app.whenReady().then(() => {
  protocol.handle('app', (req) => {
    const u = new URL(req.url);
    const dosya = path.normalize(path.join(www, decodeURIComponent(u.pathname)));
    if (!dosya.startsWith(www)) return new Response('yok', { status: 404 });
    return net.fetch(pathToFileURL(dosya).toString());
  });
  pencere();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) pencere(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
