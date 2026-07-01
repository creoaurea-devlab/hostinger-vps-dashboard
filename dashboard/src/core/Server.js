const express = require('express');
const path = require('path');

/**
 * SRP: Bootstraps and manages the Express server lifecycle.
 * No domain logic, no API calls, no routing.
 */
class Server {
  constructor(config) {
    this.config = config;
    this.app = express();
    this._setupMiddleware();
  }

  _setupMiddleware() {
    this.app.use(express.json());
    this.app.use(express.static(path.join(__dirname, '..', '..', 'public')));
  }

  /**
   * Registers a health check endpoint.
   */
  registerHealth(tokenConfigured) {
    this.app.get('/api/health', (req, res) => {
      res.json({ status: 'ok', token: tokenConfigured ? 'configured' : 'missing' });
    });
  }

  /**
   * Starts listening with auto-port-fallback.
   * @returns {Promise<number>} The actual port the server is running on.
   */
  start() {
    return new Promise((resolve, reject) => {
      const tryPort = (port, attemptsLeft = 3) => {
        const server = this.app.listen(port);

        server.on('listening', () => {
          console.log(`\n  Hostinger VPS Dashboard running at http://localhost:${port}\n`);
          resolve(port);
        });

        server.on('error', (err) => {
          if (err.code === 'EADDRINUSE' && attemptsLeft > 0) {
            console.log(`  Port ${port} in use, trying ${port + 1}...`);
            tryPort(port + 1, attemptsLeft - 1);
          } else {
            reject(err);
          }
        });
      };

      tryPort(this.config.port);
    });
  }
}

module.exports = Server;
