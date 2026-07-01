const ModuleInterface = require('./ModuleInterface');

/**
 * SRP: Manages network configuration — hostname, nameservers, PTR records,
 * panel password, recovery mode.
 * Mounts at root /api because endpoints are under /vms/:vmId/*.
 */
class NetworkingModule extends ModuleInterface {
  get name() { return 'networking'; }
  get basePath() { return '/api'; }

  register(router, api) {
    // Hostname
    router.put('/vms/:vmId/hostname', async (req, res) => {
      res.json(await api.put(`/api/vps/v1/virtual-machines/${req.params.vmId}/hostname`, req.body));
    });

    router.delete('/vms/:vmId/hostname', async (req, res) => {
      res.json(await api.del(`/api/vps/v1/virtual-machines/${req.params.vmId}/hostname`));
    });

    // Nameservers
    router.put('/vms/:vmId/nameservers', async (req, res) => {
      res.json(await api.put(`/api/vps/v1/virtual-machines/${req.params.vmId}/nameservers`, req.body));
    });

    // Panel password
    router.put('/vms/:vmId/panel-password', async (req, res) => {
      res.json(await api.put(`/api/vps/v1/virtual-machines/${req.params.vmId}/panel-password`, req.body));
    });

    // Recovery mode
    router.post('/vms/:vmId/recovery', async (req, res) => {
      res.json(await api.post(`/api/vps/v1/virtual-machines/${req.params.vmId}/recovery`));
    });

    router.delete('/vms/:vmId/recovery', async (req, res) => {
      res.json(await api.del(`/api/vps/v1/virtual-machines/${req.params.vmId}/recovery`));
    });

    // PTR records
    router.post('/vms/:vmId/ptr/:ipId', async (req, res) => {
      res.json(await api.post(`/api/vps/v1/virtual-machines/${req.params.vmId}/ptr/${req.params.ipId}`, req.body));
    });

    router.delete('/vms/:vmId/ptr/:ipId', async (req, res) => {
      res.json(await api.del(`/api/vps/v1/virtual-machines/${req.params.vmId}/ptr/${req.params.ipId}`));
    });
  }
}

module.exports = NetworkingModule;
