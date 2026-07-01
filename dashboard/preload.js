const { contextBridge } = require('electron');

// We can expose any Electron-specific APIs to the frontend here if needed in the future.
// For now, the dashboard operates mostly as a standard web app.
contextBridge.exposeInMainWorld('electronAPI', {
  // Example:
  // getDashboardVersion: () => process.env.npm_package_version,
});
