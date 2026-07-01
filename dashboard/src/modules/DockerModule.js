const ModuleInterface = require('./ModuleInterface');

const VALID_ACTIONS = ['start', 'stop', 'restart', 'update'];

/**
 * SRP: Manages Docker Compose projects — deploy, inspect, control, logs.
 * Mounts at root /api because endpoints are under /vms/:vmId/docker/*.
 */
class DockerModule extends ModuleInterface {
  get name() { return 'docker'; }
  get basePath() { return '/api'; }

  register(router, api) {
    // List projects
    router.get('/vms/:vmId/docker', async (req, res) => {
      res.json(await api.get(`/api/vps/v1/virtual-machines/${req.params.vmId}/docker`));
    });

    // Deploy new project
    router.post('/vms/:vmId/docker', async (req, res) => {
      res.json(await api.post(`/api/vps/v1/virtual-machines/${req.params.vmId}/docker`, req.body));
    });

    // Project details
    router.get('/vms/:vmId/docker/:projectName', async (req, res) => {
      res.json(await api.get(`/api/vps/v1/virtual-machines/${req.params.vmId}/docker/${req.params.projectName}`));
    });

    // Project containers
    router.get('/vms/:vmId/docker/:projectName/containers', async (req, res) => {
      res.json(await api.get(`/api/vps/v1/virtual-machines/${req.params.vmId}/docker/${req.params.projectName}/containers`));
    });

    // Project logs
    router.get('/vms/:vmId/docker/:projectName/logs', async (req, res) => {
      res.json(await api.get(`/api/vps/v1/virtual-machines/${req.params.vmId}/docker/${req.params.projectName}/logs`));
    });

    // Project actions (start/stop/restart/update)
    router.post('/vms/:vmId/docker/:projectName/:action', async (req, res) => {
      if (!VALID_ACTIONS.includes(req.params.action)) {
        return res.status(400).json({ error: true, message: `Invalid action: ${req.params.action}` });
      }
      res.json(await api.post(`/api/vps/v1/virtual-machines/${req.params.vmId}/docker/${req.params.projectName}/${req.params.action}`));
    });

    // Delete project
    router.delete('/vms/:vmId/docker/:projectName/down', async (req, res) => {
      res.json(await api.del(`/api/vps/v1/virtual-machines/${req.params.vmId}/docker/${req.params.projectName}/down`));
    });
  }
}

module.exports = DockerModule;
