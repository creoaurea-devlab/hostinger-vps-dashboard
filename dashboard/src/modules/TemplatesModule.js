const ModuleInterface = require('./ModuleInterface');

/**
 * SRP: Manages data centers and OS templates — read-only reference data.
 * Mounts at root /api because endpoints use distinct prefixes.
 */
class TemplatesModule extends ModuleInterface {
  get name() { return 'templates'; }
  get basePath() { return '/api'; }

  register(router, api) {
    router.get('/data-centers', async (req, res) => {
      res.json(await api.get('/api/vps/v1/data-centers'));
    });

    router.get('/templates', async (req, res) => {
      res.json(await api.get('/api/vps/v1/templates'));
    });

    router.get('/templates/:templateId', async (req, res) => {
      res.json(await api.get(`/api/vps/v1/templates/${req.params.templateId}`));
    });
  }
}

module.exports = TemplatesModule;
