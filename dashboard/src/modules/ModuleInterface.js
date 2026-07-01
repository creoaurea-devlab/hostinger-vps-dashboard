/**
 * ISP + LSP: Minimal contract for all modules.
 * Every module must extend this class and implement name, basePath, register.
 *
 * Modules receive dependencies via register() — never import core directly.
 */
class ModuleInterface {
  get name() {
    throw new Error(`${this.constructor.name}: name() not implemented`);
  }

  get basePath() {
    throw new Error(`${this.constructor.name}: basePath() not implemented`);
  }

  /**
   * @param {import('express').Router} router - Express router mounted at basePath
   * @param {import('../core/ApiClient')} api - Hostinger API client
   */
  register(router, api) {
    throw new Error(`${this.constructor.name}: register() not implemented`);
  }
}

module.exports = ModuleInterface;
