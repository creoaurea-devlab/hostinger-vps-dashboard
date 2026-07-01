const path = require('path');
const dotenv = require('dotenv');

/**
 * SRP: Loads and validates environment configuration.
 * No domain logic, no HTTP, no Express. Just config.
 */
class Config {
  constructor() {
    dotenv.config({ path: path.join(__dirname, '..', '..', '..', 'configs', '.env') });
  }

  static load() {
    const instance = new Config();
    return instance._build();
  }

  _build() {
    const apiToken = process.env.HOSTINGER_API_TOKEN;
    if (!apiToken) {
      throw new Error('HOSTINGER_API_TOKEN not set in .env');
    }

    return {
      port: parseInt(process.env.DASHBOARD_PORT || '3000', 10),
      apiToken,
      apiBase: process.env.HOSTINGER_API_BASE || 'https://developers.hostinger.com',
      debug: process.env.DEBUG === 'true',
    };
  }
}

module.exports = Config;
