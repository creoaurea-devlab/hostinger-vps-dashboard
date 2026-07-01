const fs = require('fs');
const path = require('path');
const express = require('express');

const ModuleInterface = require('../modules/ModuleInterface');

/**
 * OCP: Module registry auto-discovers modules from src/modules/.
 * New modules are added by dropping a file — no core changes needed.
 *
 * SRP: Only handles discovery and registration. No domain logic.
 */
class ModuleRegistry {
  constructor(config) {
    this.config = config;
    this.modules = [];
  }

  /**
   * Scans src/modules/ for *Module.js files, instantiates, and registers.
   * @param {express.Application} app
   * @param {ApiClient} api
   */
  registerAll(app, api) {
    const modulesDir = path.join(__dirname, '..', 'modules');
    const files = fs.readdirSync(modulesDir)
      .filter(f => f.endsWith('Module.js') && f !== 'ModuleInterface.js')
      .sort();

    for (const file of files) {
      const ModuleClass = require(path.join(modulesDir, file));

      if (!(ModuleClass.prototype instanceof ModuleInterface)) {
        console.warn(`  ⚠ ${file} does not extend ModuleInterface — skipping`);
        continue;
      }

      const instance = new ModuleClass(this.config);
      const router = express.Router();
      instance.register(router, api);
      app.use(instance.basePath, router);

      this.modules.push(instance);
      console.log(`  ✓ ${instance.name} module loaded (${instance.basePath})`);
    }
  }

  list() {
    return this.modules.map(m => ({ name: m.name, basePath: m.basePath }));
  }
}

module.exports = ModuleRegistry;
