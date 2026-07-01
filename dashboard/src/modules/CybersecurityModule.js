const ModuleInterface = require('./ModuleInterface');
const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

/**
 * CybersecurityModule
 * ────────────────────────────────────────────────────────────
 * Provides comprehensive server security checkup APIs:
 *  - Firewall status (UFW, iptables, fail2ban)
 *  - System security audit (lynis-inspired checks)
 *  - Attack log reader from .cybersecurity/logs/
 *  - Real-time security score calculation
 *  - SSH hardening analysis
 *  - Open port discovery
 *  - Kernel security parameter checks
 *  - Process anomaly detection
 *
 * Sourced from: awesome-security (sbilly), CISOfy/lynis, fail2ban
 */
class CybersecurityModule extends ModuleInterface {
  get name() { return 'cybersecurity'; }
  get basePath() { return '/api/cyber'; }

  constructor(config) {
    super(config);
    this.cyberDir = path.join(__dirname, '..', '..', '..', '.cybersecurityContext');
    this.logsDir = path.join(this.cyberDir, 'logs');
    this.auditsDir = path.join(this.cyberDir, 'audits');
    this.reportsDir = path.join(this.cyberDir, 'reports');
    this._ensureDirs();
  }

  _ensureDirs() {
    for (const d of [this.cyberDir, this.logsDir, this.auditsDir, this.reportsDir]) {
      if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
    }
  }

  _exec(cmd, opts = {}) {
    try {
      let finalCmd = cmd;
      if (process.env.VPS_SSH_IP) {
        const sshHost = process.env.VPS_SSH_HOST || 'root-manohostinger';
        const escapedCmd = cmd.replace(/'/g, "'\\''");
        finalCmd = `ssh -o StrictHostKeyChecking=no -o ConnectTimeout=8 ${sshHost} '${escapedCmd}'`;
      }
      return execSync(finalCmd, { timeout: 15000, encoding: 'utf8', ...opts }).trim();
    } catch {
      return '';
    }
  }

  _execSudo(cmd, opts = {}) {
    if (process.env.VPS_SSH_IP) {
      return this._exec(`sudo ${cmd}`, opts);
    }
    return this._exec(cmd, opts);
  }

  _cmdExists(cmd) {
    return this._exec(`command -v ${cmd}`) !== '';
  }

  // ── Firewall ──────────────────────────────────────────────
  _getUfwStatus() {
    if (!this._cmdExists('ufw')) return { installed: false };
    const raw = this._execSudo('ufw status numbered 2>/dev/null');
    const statusLine = this._execSudo('ufw status 2>/dev/null | head -1');
    const active = statusLine.toLowerCase().includes('active');
    const rules = [];
    for (const line of raw.split('\n')) {
      const m = line.match(/^\[\s*(\d+)\]\s+(.+)/);
      if (m) rules.push({ num: parseInt(m[1]), rule: m[2].trim() });
    }
    return { installed: true, active, status: active ? 'active' : 'inactive', rules };
  }

  _getIptablesStatus() {
    if (!this._cmdExists('iptables')) return { installed: false };
    const inputPolicy = this._execSudo("iptables -L INPUT 2>/dev/null | head -1 | grep -oP 'policy \\K\\w+'") || 'UNKNOWN';
    const ruleCount = parseInt(this._execSudo("iptables -L 2>/dev/null | grep -cE '^[A-Z]'") || '0');
    return { installed: true, input_default_policy: inputPolicy, rules_count: ruleCount };
  }

  _getFail2BanStatus() {
    if (!this._cmdExists('fail2ban-client')) return { installed: false };
    const version = this._execSudo('fail2ban-client version 2>/dev/null | head -1');
    const jailList = this._execSudo("fail2ban-client status 2>/dev/null | grep 'Jail list' | sed 's/.*Jail list://;s/ //g'");
    const jails = jailList ? jailList.split(',').filter(Boolean) : [];
    const jailData = [];
    for (const jail of jails) {
      const status = this._execSudo(`fail2ban-client status "${jail}" 2>/dev/null`);
      const banned = parseInt(status.match(/Currently banned:\s*(\d+)/)?.[1] || '0');
      const total = parseInt(status.match(/Total banned:\s*(\d+)/)?.[1] || '0');
      const ips = (status.match(/Banned IP list:\s*(.+)/)?.[1] || '').split(' ').filter(Boolean);
      jailData.push({ jail, currently_banned: banned, total_banned: total, banned_ips: ips.slice(0, 20) });
    }
    const totalBanned = jailData.reduce((s, j) => s + j.currently_banned, 0);
    return { installed: true, version, jails: jailData, total_currently_banned: totalBanned };
  }

  _getCrowdSecStatus() {
    if (!this._cmdExists('cscli')) return { installed: false };
    const version = this._exec('cscli version 2>/dev/null | head -1');
    const decisions = this._exec('cscli decisions list -o json 2>/dev/null | head -c 4096') || '[]';
    let count = 0;
    try { count = JSON.parse(decisions)?.length || 0; } catch {}
    return { installed: true, version, active_decisions: count };
  }

  // ── SSH Hardening ─────────────────────────────────────────
  _getSshConfig() {
    let raw;
    if (process.env.VPS_SSH_IP) {
      raw = this._execSudo('cat /etc/ssh/sshd_config 2>/dev/null');
    } else {
      const configPath = '/etc/ssh/sshd_config';
      if (!fs.existsSync(configPath)) return { error: 'sshd_config not found' };
      raw = fs.readFileSync(configPath, 'utf8');
    }
    if (!raw) return { error: 'sshd_config not found' };
    const get = (key) => {
      const m = raw.match(new RegExp(`^\\s*${key}\\s+(\\S+)`, 'mi'));
      return m ? m[1] : null;
    };
    const port = parseInt(get('Port') || '22');
    const rootLogin = get('PermitRootLogin') || 'not_set';
    const passAuth = get('PasswordAuthentication') || 'not_set';
    const pubkeyAuth = get('PubkeyAuthentication') || 'not_set';
    const x11 = get('X11Forwarding') || 'not_set';
    const maxAuth = parseInt(get('MaxAuthTries') || '6');
    const loginGrace = parseInt(get('LoginGraceTime') || '120');

    const issues = [];
    if (port === 22) issues.push({ severity: 'medium', msg: 'SSH on default port 22 — consider changing' });
    if (rootLogin !== 'no') issues.push({ severity: 'high', msg: 'PermitRootLogin is not "no"' });
    if (passAuth !== 'no') issues.push({ severity: 'high', msg: 'PasswordAuthentication not disabled' });
    if (x11 !== 'no') issues.push({ severity: 'low', msg: 'X11Forwarding enabled — disable if not needed' });
    if (maxAuth > 3) issues.push({ severity: 'medium', msg: `MaxAuthTries = ${maxAuth}, recommend ≤ 3` });

    const score = Math.max(0, 100 - issues.reduce((s, i) => s + (i.severity === 'high' ? 30 : i.severity === 'medium' ? 15 : 5), 0));

    return { port, root_login: rootLogin, password_auth: passAuth, pubkey_auth: pubkeyAuth, x11_forwarding: x11, max_auth_tries: maxAuth, login_grace_time: loginGrace, issues, ssh_score: score };
  }

  // ── Open Ports ────────────────────────────────────────────
  _getOpenPorts() {
    const raw = this._exec('ss -tlnp 2>/dev/null') || this._exec('netstat -tlnp 2>/dev/null');
    const ports = [];
    const seen = new Set();
    for (const line of raw.split('\n').slice(1)) {
      const portMatch = line.match(/:(\d+)\s/);
      const procMatch = line.match(/users:\(\("([^"]+)"/);
      if (portMatch) {
        const p = parseInt(portMatch[1]);
        if (!seen.has(p)) {
          seen.add(p);
          ports.push({ port: p, process: procMatch ? procMatch[1] : 'unknown', well_known: this._getWellKnownService(p) });
        }
      }
    }
    return ports.sort((a, b) => a.port - b.port).slice(0, 50);
  }

  _getWellKnownService(port) {
    const services = { 21: 'FTP', 22: 'SSH', 23: 'Telnet', 25: 'SMTP', 53: 'DNS', 80: 'HTTP', 110: 'POP3', 143: 'IMAP', 443: 'HTTPS', 465: 'SMTPS', 587: 'Submission', 993: 'IMAPS', 995: 'POP3S', 3000: 'Dev/Node', 3306: 'MySQL', 5432: 'PostgreSQL', 6379: 'Redis', 8080: 'HTTP-Alt', 8443: 'HTTPS-Alt', 27017: 'MongoDB' };
    return services[port] || null;
  }

  // ── Kernel Security ───────────────────────────────────────
  _getKernelSecurity() {
    const read = (file) => {
      if (process.env.VPS_SSH_IP) {
        const val = this._exec(`cat ${file} 2>/dev/null`);
        return val || null;
      }
      try { return fs.readFileSync(file, 'utf8').trim(); } catch { return null; }
    };
    const aslr = read('/proc/sys/kernel/randomize_va_space');
    const synCookies = read('/proc/sys/net/ipv4/tcp_syncookies');
    const ipForward = read('/proc/sys/net/ipv4/ip_forward');
    const icmpRedirect = read('/proc/sys/net/ipv4/conf/all/accept_redirects');
    const sysrq = read('/proc/sys/kernel/sysrq');
    const execShield = read('/proc/sys/kernel/exec-shield');
    const ptraceScope = read('/proc/sys/kernel/yama/ptrace_scope');

    const checks = [
      { name: 'ASLR', value: aslr, expected: '2', description: 'Address Space Layout Randomization', severity: 'high', ok: aslr === '2' },
      { name: 'SYN Cookies', value: synCookies, expected: '1', description: 'TCP SYN flood protection', severity: 'high', ok: synCookies === '1' },
      { name: 'IP Forwarding', value: ipForward, expected: '0', description: 'Packet forwarding (disable unless router)', severity: 'medium', ok: ipForward === '0' },
      { name: 'ICMP Redirects', value: icmpRedirect, expected: '0', description: 'Accept ICMP redirects (disable)', severity: 'medium', ok: icmpRedirect === '0' },
      { name: 'Sysrq', value: sysrq, expected: '0', description: 'Magic SysRq key', severity: 'low', ok: sysrq === '0' },
      { name: 'Ptrace Scope', value: ptraceScope, expected: '1', description: 'Ptrace protection (Yama)', severity: 'medium', ok: ptraceScope === '1' || ptraceScope === '2' || ptraceScope === '3' },
    ].filter(c => c.value !== null);

    return checks;
  }

  // ── Attack Logs ───────────────────────────────────────────
  _getAttackLogs(limit = 200) {
    const events = [];
    if (!fs.existsSync(this.logsDir)) return events;
    const files = fs.readdirSync(this.logsDir)
      .filter(f => f.endsWith('.ndjson'))
      .sort()
      .reverse()
      .slice(0, 7);
    for (const file of files) {
      const lines = fs.readFileSync(path.join(this.logsDir, file), 'utf8').split('\n').filter(Boolean);
      for (const line of lines) {
        try { events.push(JSON.parse(line)); } catch {}
      }
    }
    return events.sort((a, b) => new Date(b.ts) - new Date(a.ts)).slice(0, limit);
  }

  _logAttackEvent(type, ip, port, details, action = 'detected') {
    const ts = new Date().toISOString();
    const date = ts.split('T')[0];
    const logFile = path.join(this.logsDir, `traffic_${date}.ndjson`);
    const entry = JSON.stringify({ ts, type, ip, port, details, action });
    fs.appendFileSync(logFile, entry + '\n');
    return { ts, type, ip, port, details, action };
  }

  _getAttackStats() {
    const events = this._getAttackLogs(1000);
    const byType = {};
    const byIp = {};
    const byHour = {};
    for (const e of events) {
      byType[e.type] = (byType[e.type] || 0) + 1;
      if (e.ip) byIp[e.ip] = (byIp[e.ip] || 0) + 1;
      const hour = e.ts?.substring(0, 13) || 'unknown';
      byHour[hour] = (byHour[hour] || 0) + 1;
    }
    const topIps = Object.entries(byIp).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([ip, count]) => ({ ip, count }));
    const topTypes = Object.entries(byType).sort((a, b) => b[1] - a[1]).map(([type, count]) => ({ type, count }));
    return { total: events.length, by_type: topTypes, top_attacker_ips: topIps, by_hour: byHour };
  }

  // ── System Audit ──────────────────────────────────────────
  _runAudit() {
    const ufw = this._getUfwStatus();
    const f2b = this._getFail2BanStatus();
    const cs = this._getCrowdSecStatus();
    const ssh = this._getSshConfig();
    const kernel = this._getKernelSecurity();
    const ports = this._getOpenPorts();
    const iptables = this._getIptablesStatus();
    const clamav = { installed: this._cmdExists('clamscan'), version: this._exec('clamscan --version 2>/dev/null | head -1') };
    const lynis = { installed: this._cmdExists('lynis'), version: this._exec('lynis --version 2>/dev/null | head -1') };
    const rootkit = { chkrootkit: this._cmdExists('chkrootkit'), rkhunter: this._cmdExists('rkhunter') };
    const unattended = this._execSudo("dpkg -l unattended-upgrades 2>/dev/null | grep -c ^ii") === '1';

    // Security score
    let score = 0;
    if (ufw.active) score += 12;
    if (f2b.installed) score += 10;
    if (ssh.ssh_score) score += Math.round(ssh.ssh_score * 0.25);
    if (cs.installed) score += 8;
    if (clamav.installed) score += 5;
    if (lynis.installed) score += 5;
    kernel.forEach(k => { if (k.ok) score += Math.round(4); });
    if (unattended) score += 5;
    score = Math.min(100, score);

    const grade = score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 40 ? 'D' : 'F';

    const result = {
      timestamp: new Date().toISOString(),
      score,
      grade,
      firewall: { ufw, iptables },
      ids_ips: { fail2ban: f2b, crowdsec: cs },
      antivirus: { clamav },
      audit_tools: { lynis, rootkit },
      ssh,
      kernel_security: kernel,
      open_ports: ports,
      updates: { unattended_upgrades: unattended },
    };

    // Save audit
    const tag = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const auditFile = path.join(this.auditsDir, `${tag}_audit.json`);
    fs.writeFileSync(auditFile, JSON.stringify(result, null, 2));

    return result;
  }

  // ── Last Audit ─────────────────────────────────────────────
  _getLastAudit() {
    if (!fs.existsSync(this.auditsDir)) return null;
    const files = fs.readdirSync(this.auditsDir).filter(f => f.endsWith('_audit.json')).sort().reverse();
    if (!files.length) return null;
    try { return JSON.parse(fs.readFileSync(path.join(this.auditsDir, files[0]), 'utf8')); } catch { return null; }
  }

  // ── Routes ────────────────────────────────────────────────
  register(router) {
    // Full security audit (may take a few seconds)
    router.get('/audit', async (req, res) => {
      try {
        const result = this._runAudit();
        res.json({ success: true, data: result });
      } catch (err) {
        res.status(500).json({ success: false, error: err.message });
      }
    });

    // Get last saved audit
    router.get('/audit/last', (req, res) => {
      const audit = this._getLastAudit();
      res.json({ success: true, data: audit });
    });

    // Firewall status
    router.get('/firewall', (req, res) => {
      res.json({
        success: true,
        data: {
          ufw: this._getUfwStatus(),
          iptables: this._getIptablesStatus(),
          fail2ban: this._getFail2BanStatus(),
          crowdsec: this._getCrowdSecStatus(),
        }
      });
    });

    // SSH analysis
    router.get('/ssh', (req, res) => {
      res.json({ success: true, data: this._getSshConfig() });
    });

    // Kernel security
    router.get('/kernel', (req, res) => {
      res.json({ success: true, data: this._getKernelSecurity() });
    });

    // Open ports
    router.get('/ports', (req, res) => {
      res.json({ success: true, data: this._getOpenPorts() });
    });

    // Attack logs (NDJSON events)
    router.get('/logs', (req, res) => {
      const limit = parseInt(req.query.limit) || 200;
      res.json({ success: true, data: this._getAttackLogs(limit) });
    });

    // Attack stats
    router.get('/logs/stats', (req, res) => {
      res.json({ success: true, data: this._getAttackStats() });
    });

    // Log a manual attack event
    router.post('/logs', (req, res) => {
      const { type, ip, port, details, action } = req.body;
      if (!type || !ip) return res.status(400).json({ success: false, error: 'type and ip required' });
      const event = this._logAttackEvent(type, ip, port || 0, details || '', action || 'detected');
      res.json({ success: true, data: event });
    });

    // Run external audit script
    router.post('/audit/run-script', (req, res) => {
      const scriptPath = path.join(this.cyberDir, 'audit.sh');
      if (!fs.existsSync(scriptPath)) {
        return res.status(404).json({ success: false, error: 'audit.sh not found in .cybersecurity/' });
      }
      execSync(`chmod +x "${scriptPath}"`);
      const child = spawn('bash', [scriptPath], { detached: true, stdio: 'ignore' });
      child.unref();
      res.json({ success: true, message: 'Audit script started in background', pid: child.pid });
    });

    // Fail2ban: ban IP
    router.post('/fail2ban/ban', (req, res) => {
      const { ip, jail = 'sshd' } = req.body;
      if (!ip) return res.status(400).json({ success: false, error: 'ip required' });
      try {
        const out = this._execSudo(`fail2ban-client set "${jail}" banip "${ip}" 2>&1`);
        this._logAttackEvent('manual_ban', ip, 0, `jail=${jail}`, 'banned');
        res.json({ success: true, output: out });
      } catch (err) {
        res.status(500).json({ success: false, error: err.message });
      }
    });

    // Fail2ban: unban IP
    router.post('/fail2ban/unban', (req, res) => {
      const { ip, jail = 'sshd' } = req.body;
      if (!ip) return res.status(400).json({ success: false, error: 'ip required' });
      try {
        const out = this._execSudo(`fail2ban-client set "${jail}" unbanip "${ip}" 2>&1`);
        res.json({ success: true, output: out });
      } catch (err) {
        res.status(500).json({ success: false, error: err.message });
      }
    });

    // UFW: enable
    router.post('/ufw/enable', (req, res) => {
      try {
        const out = this._execSudo('echo "y" | sudo ufw enable 2>&1');
        res.json({ success: true, output: out });
      } catch (err) {
        res.status(500).json({ success: false, error: err.message });
      }
    });

    // UFW: add rule
    router.post('/ufw/rule', (req, res) => {
      const { action = 'allow', port, proto = 'tcp', from = 'any' } = req.body;
      if (!port) return res.status(400).json({ success: false, error: 'port required' });
      try {
        const cmd = `ufw ${action} from ${from} to any port ${port} proto ${proto} 2>&1`;
        const out = this._execSudo(cmd);
        res.json({ success: true, output: out });
      } catch (err) {
        res.status(500).json({ success: false, error: err.message });
      }
    });

    // Security dashboard summary
    router.get('/dashboard', (req, res) => {
      const audit = this._getLastAudit();
      const stats = this._getAttackStats();
      const f2b = this._getFail2BanStatus();
      res.json({
        success: true,
        data: {
          score: audit?.score || null,
          grade: audit?.grade || null,
          last_audit: audit?.timestamp || null,
          attack_stats: stats,
          fail2ban_bans: f2b.total_currently_banned || 0,
          ufw_active: this._getUfwStatus().active,
        }
      });
    });
  }
}

module.exports = CybersecurityModule;
