const { exec } = require('child_process');
const util = require('util');
const ModuleInterface = require('./ModuleInterface');

const execPromise = util.promisify(exec);

class PingModule extends ModuleInterface {
  get name() {
    return 'Ping';
  }

  get basePath() {
    return '/api/ping';
  }

  register(router) {
    router.post('/', async (req, res) => {
      let { host } = req.body;
      if (!host) {
        return res.status(400).json({ error: 'Host is required' });
      }

      // Basic security check to prevent command injection
      if (!/^[a-zA-Z0-9.-]+$/.test(host)) {
         return res.status(400).json({ error: 'Invalid host format' });
      }

      try {
        const { stdout, stderr } = await execPromise(`ping -c 4 ${host}`);
        res.json({ success: true, output: stdout });
      } catch (err) {
        // ping returns non-zero if unreachable
        res.status(500).json({ error: 'Ping failed or unreachable', details: err.message, stdout: err.stdout });
      }
    });
  }
}

module.exports = PingModule;
