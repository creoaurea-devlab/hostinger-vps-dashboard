const fs = require('fs');
const path = require('path');
const ModuleInterface = require('./ModuleInterface');

class ConfigManagerModule extends ModuleInterface {
  get name() {
    return 'ConfigManager';
  }

  get basePath() {
    return '/api/configs';
  }

  register(router) {
    const configDir = path.join(__dirname, '..', '..', '..', 'configs');

    router.get('/', (req, res) => {
      try {
        const files = fs.readdirSync(configDir).filter(f => f.endsWith('.conf') || f.startsWith('.env') || f === 'ssh-config-optimized');
        res.json({ files });
      } catch (err) {
        res.status(500).json({ error: 'Could not read configs directory', details: err.message });
      }
    });

    router.get('/:name', (req, res) => {
      const { name } = req.params;
      const filePath = path.join(configDir, name);
      
      // Prevent path traversal
      if (!filePath.startsWith(configDir)) {
        return res.status(403).json({ error: 'Access denied' });
      }

      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: 'Config file not found' });
      }

      try {
        const content = fs.readFileSync(filePath, 'utf8');
        res.json({ name, content });
      } catch (err) {
        res.status(500).json({ error: 'Could not read config file', details: err.message });
      }
    });

    router.post('/:name', (req, res) => {
      const { name } = req.params;
      const { content } = req.body;
      
      if (typeof content !== 'string') {
        return res.status(400).json({ error: 'Content must be a string' });
      }

      const filePath = path.join(configDir, name);
      
      if (!filePath.startsWith(configDir)) {
        return res.status(403).json({ error: 'Access denied' });
      }

      try {
        fs.writeFileSync(filePath, content, 'utf8');
        res.json({ success: true, message: 'Config updated successfully' });
      } catch (err) {
        res.status(500).json({ error: 'Could not write config file', details: err.message });
      }
    });
  }
}

module.exports = ConfigManagerModule;
