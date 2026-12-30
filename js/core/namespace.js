/* ==========================================================================
   G0887: Harpoon Archimedes — js/core/namespace.js
   Zero-global-leak single namespace registry with explicit dependency guards.
   ========================================================================== */
'use strict';

(function (global) {
  if (global.HA && global.HA.__initialized) {
    return;
  }

  const registry = Object.create(null);

  const HA = {
    __initialized: true,
    version: '1.0.0',
    gameId: 'G0887',
    title: 'Harpoon Archimedes',
    modules: registry,

    /**
     * Register a named module on window.HA. Throws on duplicate registration.
     * @param {string} name
     * @param {*} api
     */
    register(name, api) {
      if (typeof name !== 'string' || !name.trim()) {
        throw new Error('[BOOT] HA.register() requires a non-empty module name.');
      }
      if (Object.prototype.hasOwnProperty.call(registry, name)) {
        throw new Error(`[BOOT] Duplicate module registration blocked: "${name}".`);
      }
      registry[name] = api;
      return api;
    },

    /**
     * Retrieve a required module or throw a descriptive load-order error.
     * @param {string} name
     */
    require(name) {
      if (!Object.prototype.hasOwnProperty.call(registry, name)) {
        const loaded = Object.keys(registry).join(', ') || '(none)';
        throw new Error(
          `[BOOT] Missing required module "${name}". Check <script defer> order in index.html. Loaded: [${loaded}]`
        );
      }
      return registry[name];
    },

    /**
     * Check whether a module is currently registered.
     * @param {string} name
     */
    has(name) {
      return Object.prototype.hasOwnProperty.call(registry, name);
    },

    /**
     * Return sorted list of registered module names.
     */
    listModules() {
      return Object.keys(registry).sort();
    }
  };

  global.HA = HA;
})(window);
