// Usage panel: one meter per provider, showing its most-used rate window.
import { el, countdown } from '../dom.js';

export const id = 'usage';

const NAMES = { claude: 'Claude', codex: 'Codex', antigravity: 'Antigravity' };

function meter(p) {
  const name = NAMES[p.provider] ?? p.provider;
  if (!p.ok) {
    return el('div', { class: 'meter unavailable', title: p.error },
      el('span', { class: 'meter-name' }, name),
      el('span', { class: 'meter-note' }, 'unavailable'));
  }
  const top = p.windows.reduce((a, b) => (b.usedPercent > a.usedPercent ? b : a));
  const pct = Math.round(top.usedPercent);
  const level = pct >= 90 ? 'high' : pct >= 70 ? 'mid' : 'low';
  const tip = p.windows.map((w) => `${w.label}: ${Math.round(w.usedPercent)}%`).join('\n');
  const bar = el('div', { class: `bar ${level}` }, el('div', { class: 'fill' }));
  bar.firstChild.style.width = `${pct}%`;
  return el('div', { class: 'meter', title: tip },
    el('span', { class: 'meter-name' }, name),
    bar,
    el('span', { class: 'meter-note' },
      `${pct}%`, top.resetsAt ? ` · ${countdown(top.resetsAt)}` : ''));
}

export function render(root, data) {
  root.hidden = !data.available;
  if (!data.available) return;
  root.replaceChildren(...data.providers.map(meter));
}
