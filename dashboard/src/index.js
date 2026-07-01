/**
 * Composition Root — wires all dependencies.
 * This is the ONLY file that knows about concrete implementations.
 *
 * Flow:
 *   Config.load() → { port, apiToken, apiBase }
 *   new ApiClient(config) → api
 *   new Server(config) → app
 *   new ModuleRegistry(config) → registry
 *   registry.registerAll(app, api) → auto-discovers & mounts all modules
 *   server.registerHealth() → /api/health
 *   server.start() → listening
 */

const Config = require('./core/Config');
const ApiClient = require('./core/ApiClient');
const Server = require('./core/Server');
const ModuleRegistry = require('./core/ModuleRegistry');

async function bootstrap() {
  console.log('\n  Booting Hostinger VPS Dashboard...\n');

  const config = Config.load();
  const api = new ApiClient(config);
  const server = new Server(config);
  const registry = new ModuleRegistry(config);

  console.log('  Loading modules:');
  registry.registerAll(server.app, api);

  server.registerHealth(true);

  const port = await server.start();
  return { port, server, app: server.app };
}

module.exports = { bootstrap };
