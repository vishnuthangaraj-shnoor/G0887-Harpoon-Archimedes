/* ==========================================================================
   G0887: Harpoon Archimedes — js/tests/test-runner.js
   Zero-dependency in-browser automated verification suite (?test=1).
   ========================================================================== */
'use strict';

(function (HA) {
  const logger = HA.require('logger');
  const dom = HA.require('dom-helpers');

  const suites = [];

  function registerSuite(name, fn) {
    suites.push({ name, fn });
  }

  function assert(cond, msg) {
    if (!cond) throw new Error(msg || 'Assertion failed');
  }

  function assertEqual(actual, expected, msg) {
    if (actual !== expected) {
      throw new Error(`${msg || 'assertEqual'} (expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)})`);
    }
  }

  function assertNear(actual, expected, eps, msg) {
    if (Math.abs(actual - expected) > eps) {
      throw new Error(`${msg || 'assertNear'} (expected ${expected} ± ${eps}, got ${actual})`);
    }
  }

  function renderOverlay(summary) {
    const existing = document.getElementById('ha-test-overlay');
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

    const rows = summary.results.map((r) => dom.el('div', {
      style: `padding: 3px 0; color: ${r.pass ? '#6EE7B7' : '#FCA5A5'};`,
      text: `${r.pass ? '✓' : '✗'} [${r.suite}] ${r.name}${r.error ? ` — ${r.error}` : ''}`
    }));

    const box = dom.el('div', {
      id: 'ha-test-overlay',
      class: summary.failed > 0 ? 'test-overlay has-fail' : 'test-overlay',
      role: 'region',
      'aria-label': 'Automated test results'
    }, [
      dom.el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;' }, [
        dom.el('strong', {
          style: `color:${summary.failed > 0 ? '#FCA5A5' : '#34D399'};font-size:0.84rem;`,
          text: `Self-Tests: ${summary.passed} passed / ${summary.failed} failed (${summary.ms} ms)`
        }),
        dom.el('button', {
          class: 'btn btn-icon',
          type: 'button',
          'aria-label': 'Close test overlay',
          on: { click: () => box.parentNode && box.parentNode.removeChild(box) }
        }, dom.ICONS.close())
      ]),
      dom.el('div', { style: 'display:flex;flex-direction:column;gap:2px;' }, rows)
    ]);

    document.body.appendChild(box);
  }

  function runAll(showOverlay = true) {
    const t0 = performance.now ? performance.now() : Date.now();
    const results = [];
    let passed = 0;
    let failed = 0;

    suites.forEach((suite) => {
      const api = {
        test(name, fn) {
          try {
            fn({ assert, assertEqual, assertNear });
            passed += 1;
            results.push({ suite: suite.name, name, pass: true, error: null });
          } catch (err) {
            failed += 1;
            results.push({ suite: suite.name, name, pass: false, error: err.message });
            logger.error('TEST', `FAIL [${suite.name}] ${name}: ${err.message}`);
          }
        }
      };
      suite.fn(api);
    });

    const t1 = performance.now ? performance.now() : Date.now();
    const summary = {
      passed,
      failed,
      total: passed + failed,
      ms: Math.max(0, Math.round(t1 - t0)),
      results
    };

    logger.info('TEST', `Completed ${summary.total} tests: ${passed} passed, ${failed} failed (${summary.ms} ms).`);
    if (showOverlay && typeof document !== 'undefined' && document.body) {
      renderOverlay(summary);
    }
    return summary;
  }

  HA.register('test-runner', {
    registerSuite,
    runAll
  });
})(window.HA);
