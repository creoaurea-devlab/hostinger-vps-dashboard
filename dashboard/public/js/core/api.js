// js/core/api.js

export const API = {
  base: '/api',
  defaultTimeout: 10000, // 10 seconds

  async fetchWithTimeout(url, options = {}) {
    const { timeout = this.defaultTimeout, ...fetchOptions } = options;
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, {
        ...fetchOptions,
        signal: controller.signal
      });
      clearTimeout(id);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      clearTimeout(id);
      if (error.name === 'AbortError') {
        console.warn(`Request timed out: ${url}`);
        return { error: true, message: 'Connection timed out. Please try again.' };
      }
      console.error(`Fetch error for ${url}:`, error);
      return { error: true, message: error.message || 'Network request failed' };
    }
  },

  async get(path) {
    return this.fetchWithTimeout(`${this.base}${path}`);
  },

  async post(path, body) {
    return this.fetchWithTimeout(`${this.base}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  },

  async put(path, body) {
    return this.fetchWithTimeout(`${this.base}${path}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  },

  async del(path) {
    return this.fetchWithTimeout(`${this.base}${path}`, { method: 'DELETE' });
  }
};
