/**
 * SRP: HTTP client for Hostinger API.
 * Handles auth, error normalization, and JSON parsing.
 * No domain logic, no Express, no routing.
 *
 * DIP: Modules depend on this abstraction (injected via register()),
 * never on fetch() directly.
 */
class ApiClient {
  constructor({ apiToken, apiBase }) {
    this.apiBase = apiBase;
    this.headers = {
      'Authorization': `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    };
  }

  async _request(method, endpoint, body) {
    const url = `${this.apiBase}${endpoint}`;
    const options = { method, headers: { ...this.headers } };
    if (body !== undefined) {
      options.body = JSON.stringify(body);
    }

    const resp = await fetch(url, options);
    const data = await resp.json().catch(() => ({}));

    if (!resp.ok) {
      return {
        error: true,
        status: resp.status,
        message: data.message || resp.statusText,
        details: data,
      };
    }

    return data;
  }

  get(path) {
    return this._request('GET', path);
  }

  post(path, body) {
    return this._request('POST', path, body);
  }

  put(path, body) {
    return this._request('PUT', path, body);
  }

  del(path) {
    return this._request('DELETE', path);
  }
}

module.exports = ApiClient;
