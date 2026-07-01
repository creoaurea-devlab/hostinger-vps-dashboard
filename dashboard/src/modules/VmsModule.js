const ModuleInterface = require('./ModuleInterface');

const VALID_ACTIONS = ['start', 'stop', 'restart'];

/**
 * SRP: Manages VPS instance lifecycle — list, details, metrics, power actions,
 * recreate, setup, root password, snapshots.
 */
class VmsModule extends ModuleInterface {
  get name() { return 'vms'; }
  get basePath() { return '/api/vms'; }

  register(router, api) {
    router.get('/', async (req, res) => {
      res.json(await api.get('/api/vps/v1/virtual-machines'));
    });

    router.get('/:vmId', async (req, res) => {
      res.json(await api.get(`/api/vps/v1/virtual-machines/${req.params.vmId}`));
    });

    router.get('/:vmId/metrics', async (req, res) => {
      const now = new Date();
      const from = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const dateFrom = encodeURIComponent(req.query.date_from || from.toISOString());
      const dateTo = encodeURIComponent(req.query.date_to || now.toISOString());
      res.json(await api.get(
        `/api/vps/v1/virtual-machines/${req.params.vmId}/metrics?date_from=${dateFrom}&date_to=${dateTo}`
      ));
    });

    router.get('/:vmId/actions', async (req, res) => {
      res.json(await api.get(`/api/vps/v1/virtual-machines/${req.params.vmId}/actions`));
    });

    router.get('/:vmId/actions/:actionId', async (req, res) => {
      res.json(await api.get(`/api/vps/v1/virtual-machines/${req.params.vmId}/actions/${req.params.actionId}`));
    });

    // Recreate VM (must be before generic action route)
    router.post('/:vmId/recreate', async (req, res) => {
      res.json(await api.post(`/api/vps/v1/virtual-machines/${req.params.vmId}/recreate`, req.body));
    });

    // Setup purchased VM
    router.post('/:vmId/setup', async (req, res) => {
      res.json(await api.post(`/api/vps/v1/virtual-machines/${req.params.vmId}/setup`, req.body));
    });

    // Snapshots (must be before generic action route)
    router.get('/:vmId/snapshot', async (req, res) => {
      res.json(await api.get(`/api/vps/v1/virtual-machines/${req.params.vmId}/snapshot`));
    });

    router.post('/:vmId/snapshot', async (req, res) => {
      res.json(await api.post(`/api/vps/v1/virtual-machines/${req.params.vmId}/snapshot`));
    });

    router.delete('/:vmId/snapshot', async (req, res) => {
      res.json(await api.del(`/api/vps/v1/virtual-machines/${req.params.vmId}/snapshot`));
    });

    router.post('/:vmId/snapshot/restore', async (req, res) => {
      res.json(await api.post(`/api/vps/v1/virtual-machines/${req.params.vmId}/snapshot/restore`));
    });

    // Set root password
    router.put('/:vmId/root-password', async (req, res) => {
      res.json(await api.put(`/api/vps/v1/virtual-machines/${req.params.vmId}/root-password`, req.body));
    });

    // Power actions: start, stop, restart (registered last to avoid conflicts)
    router.post('/:vmId/:action', async (req, res) => {
      if (!VALID_ACTIONS.includes(req.params.action)) {
        return res.status(400).json({ error: true, message: `Invalid action: ${req.params.action}` });
      }
      res.json(await api.post(`/api/vps/v1/virtual-machines/${req.params.vmId}/${req.params.action}`));
    });
  }
}

module.exports = VmsModule;
