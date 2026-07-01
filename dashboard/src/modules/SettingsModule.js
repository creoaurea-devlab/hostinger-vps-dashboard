const fs = require('fs');
const path = require('path');
const ModuleInterface = require('./ModuleInterface');

class SettingsModule extends ModuleInterface {
  get name() {
    return 'Settings';
  }

  get basePath() {
    return '/api/settings';
  }

  register(router) {
    const dataDir = path.join(__dirname, '..', '..', 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const settingsFile = path.join(dataDir, 'settings.json');

    const defaultSettings = {
      allowedPorts: [80, 443, 6898],
      refreshInterval: 30000,
    };

    router.get('/', (req, res) => {
      try {
        if (!fs.existsSync(settingsFile)) {
          return res.json(defaultSettings);
        }
        const data = fs.readFileSync(settingsFile, 'utf8');
        const settings = { ...defaultSettings, ...JSON.parse(data) };
        res.json(settings);
      } catch (err) {
        res.status(500).json({ error: 'Could not load settings', details: err.message });
      }
    });

    router.post('/', (req, res) => {
      try {
        const currentData = fs.existsSync(settingsFile) ? JSON.parse(fs.readFileSync(settingsFile, 'utf8')) : defaultSettings;
        const newSettings = { ...currentData, ...req.body };
        fs.writeFileSync(settingsFile, JSON.stringify(newSettings, null, 2), 'utf8');
        res.json({ success: true, settings: newSettings });
      } catch (err) {
        res.status(500).json({ error: 'Could not save settings', details: err.message });
      }
    });
  }
}

module.exports = SettingsModule;
