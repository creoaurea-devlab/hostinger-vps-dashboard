const ModuleInterface = require('./ModuleInterface');

/**
 * SRP: Manages firewalls — CRUD, rules, activate/deactivate/sync on VMs.
 */
class FirewallModule extends ModuleInterface {
  get name() { return 'firewall'; }
  get basePath() { return '/api/firewalls'; }

  register(router, api) {
    router.get('/', async (req, res) => {
      res.json(await api.get('/api/vps/v1/firewall'));
    });

    router.get('/:fwId', async (req, res) => {
      res.json(await api.get(`/api/vps/v1/firewall/${req.params.fwId}`));
    });

    router.post('/', async (req, res) => {
      res.json(await api.post('/api/vps/v1/firewall', req.body));
    });

    router.delete('/:fwId', async (req, res) => {
      res.json(await api.del(`/api/vps/v1/firewall/${req.params.fwId}`));
    });

    router.post('/:fwId/activate/:vmId', async (req, res) => {
      res.json(await api.post(`/api/vps/v1/firewall/${req.params.fwId}/activate/${req.params.vmId}`));
    });

    router.post('/:fwId/deactivate/:vmId', async (req, res) => {
      res.json(await api.post(`/api/vps/v1/firewall/${req.params.fwId}/deactivate/${req.params.vmId}`));
    });

    router.post('/:fwId/sync/:vmId', async (req, res) => {
      res.json(await api.post(`/api/vps/v1/firewall/${req.params.fwId}/sync/${req.params.vmId}`));
    });

    router.post('/:fwId/rules', async (req, res) => {
      res.json(await api.post(`/api/vps/v1/firewall/${req.params.fwId}/rules`, req.body));
    });

    router.put('/:fwId/rules/:ruleId', async (req, res) => {
      res.json(await api.put(`/api/vps/v1/firewall/${req.params.fwId}/rules/${req.params.ruleId}`, req.body));
    });

    router.delete('/:fwId/rules/:ruleId', async (req, res) => {
      res.json(await api.del(`/api/vps/v1/firewall/${req.params.fwId}/rules/${req.params.ruleId}`));
    });
  }
}

module.exports = FirewallModule;
