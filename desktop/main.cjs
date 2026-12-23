const { app, BrowserWindow, protocol, session, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');

// electron-builder's portable launcher supplies the original executable directory.
// Keep browser storage and cache on the portable drive across launches.
if (process.platform === 'win32' && process.env.PORTABLE_EXECUTABLE_DIR) {
    const dataDir = path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'StarMeld-Data');
    fsSync.mkdirSync(dataDir, { recursive: true });
    app.setPath('userData', dataDir);
    app.setPath('sessionData', dataDir);
}

protocol.registerSchemesAsPrivileged([{
    scheme: 'starmeld',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true }
}]);

const root = path.resolve(__dirname, '..');

function isAppUrl(value) {
    try {
        const url = new URL(value);
        return url.protocol === 'starmeld:' && url.hostname === 'app' && !url.port && !url.username && !url.password;
    } catch {
        return false;
    }
}

function openExternal(value) {
    try {
        const url = new URL(value);
        if (url.protocol === 'https:' && !url.username && !url.password) {
            shell.openExternal(url.href).catch(console.error);
        }
    } catch { /* Ignore invalid URLs. */ }
}

function createWindow() {
    const window = new BrowserWindow({
        width: 1280,
        height: 900,
        minWidth: 760,
        minHeight: 540,
        title: 'StarMeld',
        autoHideMenuBar: true,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true
        }
    });

    window.webContents.setWindowOpenHandler(({ url }) => {
        openExternal(url);
        return { action: 'deny' };
    });
    window.webContents.on('will-navigate', (event, url) => {
        if (!isAppUrl(url)) {
            event.preventDefault();
            openExternal(url);
        }
    });
    window.loadURL('starmeld://app/index.html');
}

app.whenReady().then(() => {
    protocol.handle('starmeld', async request => {
        if (!isAppUrl(request.url) || request.method !== 'GET') return new Response(null, { status: 403 });
        let pathname;
        try {
            pathname = decodeURIComponent(new URL(request.url).pathname);
        } catch {
            return new Response(null, { status: 400 });
        }
        // Only expose the static web application assets.
        if (!/^\/(index\.html|(?:css|js|data)\/[a-zA-Z0-9_./-]+)$/.test(pathname) ||
            pathname.split('/').some(part => part === '..' || part === '.')) {
            return new Response(null, { status: 404 });
        }
        const file = path.resolve(root, '.' + pathname);
        if (!file.startsWith(root + path.sep)) return new Response(null, { status: 403 });
        const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json' };
        const contentType = types[path.extname(file)];
        if (!contentType) return new Response(null, { status: 404 });
        try {
            const content = await fs.readFile(file);
            return new Response(content, { headers: { 'Content-Type': contentType + '; charset=utf-8' } });
        } catch {
            return new Response(null, { status: 404 });
        }
    });

    const appSession = session.defaultSession;
    appSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
    appSession.on('will-download', (_event, item) => {
        item.setSaveDialogOptions({ defaultPath: path.basename(item.getFilename()) });
    });
    createWindow();
    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});
