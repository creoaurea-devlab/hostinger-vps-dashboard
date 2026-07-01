const { app, BrowserWindow } = require('electron');
const path = require('path');
const { bootstrap } = require('./src');

let mainWindow;
let localServer;

async function createWindow(port) {
  mainWindow = new BrowserWindow({
    width: 1024,
    height: 768,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    title: 'Hostinger VPS Dashboard',
  });

  // Load the locally running Express app
  await mainWindow.loadURL(`http://localhost:${port}`);

  mainWindow.on('closed', function () {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  try {
    const { port, server } = await bootstrap();
    localServer = server;
    createWindow(port);

    app.on('activate', function () {
      if (BrowserWindow.getAllWindows().length === 0) createWindow(port);
    });
  } catch (error) {
    console.error('\n  Failed to start backend server:', error.message, '\n');
    app.quit();
  }
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Optionally gracefully shut down the Express server when Electron quits
app.on('will-quit', () => {
  if (localServer && typeof localServer.close === 'function') {
    localServer.close();
  }
});
