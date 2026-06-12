const { app, BrowserWindow, Menu, Tray, ipcMain, shell, dialog } = require('electron');
const path  = require('path');
const http  = require('http');
const { spawn, exec } = require('child_process');
const fs    = require('fs');

const PHP_PORT = 8090;
const APP_ROOT = path.join(__dirname, 'www');

let mainWindow = null;
let tray       = null;
let phpServer  = null;
let serverReady= false;

function startPHPServer() {
    return new Promise((resolve, reject) => {
        exec('php --version', (err) => {
            if (err) {
                dialog.showErrorBox('PHP Required',
                    'PHP is required to run this application.\n\n' +
                    'Linux: sudo apt install php\n' +
                    'macOS: brew install php\n' +
                    'Windows: https://windows.php.net/download/');
                app.quit();
                return;
            }

            phpServer = spawn('php', ['-S', `127.0.0.1:${PHP_PORT}`, '-t', APP_ROOT], {
                stdio: ['ignore', 'pipe', 'pipe'],
                detached: false,
            });

            phpServer.stderr.on('data', d => console.log('[PHP]', d.toString().trim()));

            phpServer.on('error', err => reject(err));

            let attempts = 0;
            const poll = setInterval(() => {
                attempts++;
                http.get(`http://127.0.0.1:${PHP_PORT}/brevard_report/`, res => {
                    clearInterval(poll);
                    serverReady = true;
                    resolve();
                }).on('error', () => {
                    if (attempts > 30) { clearInterval(poll); reject(new Error('PHP server timeout')); }
                });
            }, 300);
        });
    });
}

function stopPHPServer() {
    if (phpServer) { phpServer.kill(); phpServer = null; }
}

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1440,
        height: 685,
        minWidth: 800,
        minHeight: 600,
        title: 'Brevard Intelligence Platform',
        backgroundColor: '#060D1A',
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            webviewTag: true,
            webSecurity: false,
            preload: path.join(__dirname, 'preload.js'),
        },
        icon: path.join(__dirname, 'assets', 'icon.png'),
        show: false,
        maximizable: true,
        maximizable: true,
    });

    mainWindow.loadFile(path.join(__dirname, 'app.html'));
    mainWindow.once('ready-to-show', () => { mainWindow.show(); mainWindow.focus(); });
    mainWindow.on('closed', () => { mainWindow = null; });
}

function buildMenu() {
    const template = [
        { label: 'File', submenu: [
            { label: 'Refresh', accelerator: 'CmdOrCtrl+R', click: () => mainWindow?.webContents.send('refresh') },
            { type: 'separator' },
            { role: 'quit' }
        ]},
        { label: 'View', submenu: [
            { label: 'Market Report',    accelerator: 'CmdOrCtrl+1', click: () => mainWindow?.webContents.send('navigate', 'report') },
            { label: 'Sales Registry',   accelerator: 'CmdOrCtrl+2', click: () => mainWindow?.webContents.send('navigate', 'sales') },
            { label: 'Matchmaker',       accelerator: 'CmdOrCtrl+3', click: () => mainWindow?.webContents.send('navigate', 'matchmaker') },
            { type: 'separator' },
            { role: 'togglefullscreen' },
            { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' },
        ]},
        { label: 'Developer', submenu: [{ role: 'toggleDevTools' }] },
    ];
    Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

ipcMain.handle('get-php-port', () => PHP_PORT);
ipcMain.handle('get-server-ready', () => serverReady);

app.whenReady().then(async () => {
    buildMenu();
    try {
        console.log('Starting PHP server on port', PHP_PORT);
        await startPHPServer();
        console.log('PHP server ready');
    } catch (err) {
        console.error('PHP server failed:', err);
    }
    createWindow();
});

app.on('window-all-closed', () => { stopPHPServer(); if (process.platform !== 'darwin') app.quit(); });
app.on('before-quit', () => stopPHPServer());
