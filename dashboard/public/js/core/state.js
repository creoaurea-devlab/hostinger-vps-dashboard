// js/core/state.js

class State {
  constructor() {
    this.data = {
      vms: [],
      selectedVmId: null,
      selectedVm: null,
      firewalls: [],
      sshKeys: [],
      currentView: 'overview',
      refreshTimer: null,
      lastMetrics: null,
      widgetMode: false,
    };
    this.listeners = {};
  }

  get(key) {
    return this.data[key];
  }

  set(key, value) {
    this.data[key] = value;
    this.notify(key, value);
  }

  subscribe(key, callback) {
    if (!this.listeners[key]) {
      this.listeners[key] = [];
    }
    this.listeners[key].push(callback);
  }

  notify(key, value) {
    if (this.listeners[key]) {
      this.listeners[key].forEach(callback => callback(value));
    }
  }
}

export const state = new State();
