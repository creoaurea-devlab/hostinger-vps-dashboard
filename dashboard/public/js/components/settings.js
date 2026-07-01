import { API } from '../core/api.js';
import { state } from '../core/state.js';
import { $, toast } from '../core/utils.js';

export async function loadSettings() {
  try {
    const data = await API.get('/settings');
    if (data.error) throw new Error(data.error);

    const portsInput = $('settings-ports');
    const refreshInput = $('settings-refresh');

    if (portsInput && data.allowedPorts) {
      portsInput.value = data.allowedPorts.join(', ');
    }
    if (refreshInput && data.refreshInterval) {
      refreshInput.value = data.refreshInterval;
    }
    
    // Store in global state
    state.set('settings', data);
  } catch (err) {
    toast(`Failed to load settings: ${err.message}`, 'error');
  }
}

export function initSettings() {
  const form = $('settings-form');
  if (!form) return;

  // Use event delegation or direct submit listener
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const portsInput = $('settings-ports').value;
    const refreshInput = parseInt($('settings-refresh').value, 10);
    
    const allowedPorts = portsInput.split(',').map(p => parseInt(p.trim(), 10)).filter(p => !isNaN(p));
    
    const newSettings = {
      allowedPorts,
      refreshInterval: isNaN(refreshInput) ? 30000 : refreshInput
    };
    
    const btn = $('save-settings-btn');
    const originalText = btn.textContent;
    btn.textContent = 'Saving...';
    btn.disabled = true;

    try {
      const res = await API.post('/settings', newSettings);
      if (res.error) throw new Error(res.error);
      
      toast('Settings saved successfully!', 'success');
      state.set('settings', res.settings);
      
      // Notify main to update refresh interval
      const event = new CustomEvent('settingsUpdated', { detail: res.settings });
      window.dispatchEvent(event);
    } catch (err) {
      toast(`Failed to save settings: ${err.message}`, 'error');
    } finally {
      btn.textContent = originalText;
      btn.disabled = false;
    }
  });
}
