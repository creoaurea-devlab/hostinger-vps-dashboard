const ModuleInterface = require('./ModuleInterface');

/**
 * SRP: Manages security — Monarx malware scanner, SSH keys, backups.
 * Note: This module mounts at root /api because its endpoints span
 * multiple prefixes (/ssh-keys, /vms/:vmId/monarx, /vms/:vmId/backups).
 */
class SecurityModule extends ModuleInterface {
  get name() { return 'security'; }
  get basePath() { return '/api'; }

  register(router, api) {
    // Monarx malware scanner
    router.get('/vms/:vmId/monarx', async (req, res) => {
      res.json(await api.get(`/api/vps/v1/virtual-machines/${req.params.vmId}/monarx`));
    });

    router.post('/vms/:vmId/monarx', async (req, res) => {
      res.json(await api.post(`/api/vps/v1/virtual-machines/${req.params.vmId}/monarx`));
    });

    router.delete('/vms/:vmId/monarx', async (req, res) => {
      res.json(await api.del(`/api/vps/v1/virtual-machines/${req.params.vmId}/monarx`));
    });

    // SSH keys
    router.get('/ssh-keys', async (req, res) => {
      res.json(await api.get('/api/vps/v1/public-keys'));
    });

    router.post('/ssh-keys', async (req, res) => {
      res.json(await api.post('/api/vps/v1/public-keys', req.body));
    });

    router.delete('/ssh-keys/:keyId', async (req, res) => {
      res.json(await api.del(`/api/vps/v1/public-keys/${req.params.keyId}`));
    });

    // Backups
    router.get('/vms/:vmId/backups', async (req, res) => {
      res.json(await api.get(`/api/vps/v1/virtual-machines/${req.params.vmId}/backups`));
    });

    router.post('/vms/:vmId/backups/:backupId/restore', async (req, res) => {
      res.json(await api.post(`/api/vps/v1/virtual-machines/${req.params.vmId}/backups/${req.params.backupId}/restore`));
    });

    // VM SSH keys
    router.get('/vms/:vmId/public-keys', async (req, res) => {
      res.json(await api.get(`/api/vps/v1/virtual-machines/${req.params.vmId}/public-keys`));
    });

    // Attach public key to VM
    router.post('/vms/:vmId/public-keys/attach', async (req, res) => {
      res.json(await api.post(`/api/vps/v1/public-keys/attach/${req.params.vmId}`, req.body));
    });
  }
}

module.exports = SecurityModule;
