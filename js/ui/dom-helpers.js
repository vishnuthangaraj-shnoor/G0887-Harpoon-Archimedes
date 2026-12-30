/* ==========================================================================
   G0887: Harpoon Archimedes — js/ui/dom-helpers.js
   Safe zero-innerHTML DOM builder, cached SVG icon helpers & star rows.
   ========================================================================== */
'use strict';

(function (HA) {
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach((k) => {
        const v = attrs[k];
        if (v === undefined || v === null || v === false) return;
        if (k === 'class' || k === 'className') {
          node.className = String(v);
        } else if (k === 'text') {
          node.textContent = String(v);
        } else if (k === 'on' && typeof v === 'object') {
          Object.keys(v).forEach((ev) => node.addEventListener(ev, v[ev]));
        } else if (k === 'dataset' && typeof v === 'object') {
          Object.keys(v).forEach((dk) => { node.dataset[dk] = String(v[dk]); });
        } else if (v === true) {
          node.setAttribute(k, '');
        } else {
          node.setAttribute(k, String(v));
        }
      });
    }
    if (children !== undefined && children !== null) {
      const list = Array.isArray(children) ? children : [children];
      list.forEach((child) => {
        if (child === null || child === undefined || child === false) return;
        if (typeof child === 'string' || typeof child === 'number') {
          node.appendChild(document.createTextNode(String(child)));
        } else {
          node.appendChild(child);
        }
      });
    }
    return node;
  }

  function clear(node) {
    while (node && node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function makeSvg(paths, viewBox = '0 0 24 24', className = '') {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', viewBox);
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    if (className) svg.setAttribute('class', className);

    paths.forEach((def) => {
      const child = document.createElementNS(SVG_NS, def.tag || 'path');
      Object.keys(def).forEach((k) => {
        if (k !== 'tag') child.setAttribute(k, def[k]);
      });
      svg.appendChild(child);
    });
    return svg;
  }

  const ICONS = {
    play: () => makeSvg([{ tag: 'polygon', points: '6 4 20 12 6 20 6 4', fill: 'currentColor', stroke: 'none' }]),
    pause: () => makeSvg([
      { tag: 'rect', x: '6', y: '4', width: '4', height: '16', rx: '1', fill: 'currentColor', stroke: 'none' },
      { tag: 'rect', x: '14', y: '4', width: '4', height: '16', rx: '1', fill: 'currentColor', stroke: 'none' }
    ]),
    retry: () => makeSvg([
      { d: 'M3 12a9 9 0 1 0 3-6.7L3 8' },
      { d: 'M3 3v5h5' }
    ]),
    volumeOn: () => makeSvg([
      { tag: 'polygon', points: '11 5 6 9 2 9 2 15 6 15 11 19 11 5' },
      { d: 'M15.5 8.5a5 5 0 0 1 0 7' },
      { d: 'M19 5a10 10 0 0 1 0 14' }
    ]),
    volumeOff: () => makeSvg([
      { tag: 'polygon', points: '11 5 6 9 2 9 2 15 6 15 11 19 11 5' },
      { d: 'M22 9l-6 6' },
      { d: 'M16 9l6 6' }
    ]),
    lock: () => makeSvg([
      { tag: 'rect', x: '5', y: '11', width: '14', height: '10', rx: '2' },
      { d: 'M8 11V7a4 4 0 0 1 8 0v4' }
    ]),
    star: (earned) => makeSvg(
      [{ tag: 'polygon', points: '12 2 15.1 8.3 22 9.3 17 14.1 18.2 21 12 17.7 5.8 21 7 14.1 2 9.3 8.9 8.3 12 2', fill: earned ? 'currentColor' : 'none' }],
      '0 0 24 24',
      earned ? 'star-icon is-earned' : 'star-icon'
    ),
    gear: () => makeSvg([
      { tag: 'circle', cx: '12', cy: '12', r: '3' },
      { d: 'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.51 1H21a2 2 0 1 1 0 4h-.09c-.74-.02-1.25.4-1.51 1z' }
    ]),
    book: () => makeSvg([
      { d: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20' },
      { d: 'M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z' }
    ]),
    flare: () => makeSvg([
      { tag: 'polygon', points: '12 2 14.5 9 22 12 14.5 15 12 22 9.5 15 2 12 9.5 9 12 2', fill: 'currentColor', stroke: 'none' }
    ]),
    close: () => makeSvg([
      { d: 'M18 6L6 18' },
      { d: 'M6 6l12 12' }
    ]),
    back: () => makeSvg([
      { d: 'M15 18l-6-6 6-6' }
    ]),
    bug: () => makeSvg([
      { tag: 'rect', x: '8', y: '6', width: '8', height: '14', rx: '4' },
      { d: 'M12 6V2' },
      { d: 'M4 12h4M16 12h4M5 17l3-1M19 17l-3-1M5 7l3 1M19 7l-3 1' }
    ])
  };

  function makeStarRow(earnedCount, large) {
    const row = el('div', { class: large ? 'stars-row stars-row--lg' : 'stars-row', 'aria-label': `${earnedCount} of 3 stars` });
    for (let i = 1; i <= 3; i += 1) {
      row.appendChild(ICONS.star(i <= earnedCount));
    }
    return row;
  }

  function downloadTextFile(filename, content, mime = 'application/json') {
    try {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      return true;
    } catch (_) {
      return false;
    }
  }

  HA.register('dom-helpers', {
    el,
    clear,
    ICONS,
    makeStarRow,
    downloadTextFile
  });
})(window.HA);
