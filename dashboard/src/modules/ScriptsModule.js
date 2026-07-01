const ModuleInterface = require('./ModuleInterface');

/**
 * SRP: Manages post-install automation scripts — list and delete.
 * Mounts at root /api because endpoint uses /post-install-scripts prefix.
 */
class ScriptsModule extends ModuleInterface {
  get name() { return 'scripts'; }
  get basePath() { return '/api'; }

  register(router, api) {
    router.get('/post-install-scripts', async (req, res) => {
      res.json(await api.get('/api/vps/v1/post-install-scripts'));
    });

    router.get('/post-install-scripts/:scriptId', async (req, res) => {
      res.json(await api.get(`/api/vps/v1/post-install-scripts/${req.params.scriptId}`));
    });

    router.post('/post-install-scripts', async (req, res) => {
      res.json(await api.post('/api/vps/v1/post-install-scripts', req.body));
    });

    router.put('/post-install-scripts/:scriptId', async (req, res) => {
      res.json(await api.put(`/api/vps/v1/post-install-scripts/${req.params.scriptId}`, req.body));
    });

    router.delete('/post-install-scripts/:scriptId', async (req, res) => {
      res.json(await api.del(`/api/vps/v1/post-install-scripts/${req.params.scriptId}`));
    });
  }
}

module.exports = ScriptsModule;
