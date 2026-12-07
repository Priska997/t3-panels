// Front-end panel registry: each panel module exports `id` and
// `render(root, data, refresh)`, and optionally `query()` for /api/<id>.
import * as usage from './panels/usage.js';
import * as threads from './panels/threads.js';
import { el } from './dom.js';

const panels = [usage, threads];
const REFRESH_MS = 10_000;

async function refreshPanel(panel) {
  const root = document.getElementById(`panel-${panel.id}`);
  try {
    const res = await fetch(`/api/${panel.id}${panel.query ? panel.query() : ''}`, { cache: 'no-store' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    panel.render(root, data, () => refreshPanel(panel));
  } catch (err) {
    root.hidden = false;
    root.replaceChildren(el('p', { class: 'error' }, `${panel.id}: ${err.message}`));
  }
}

function refreshAll() {
  return Promise.all(panels.map(refreshPanel));
}

refreshAll();
setInterval(() => { if (!document.hidden) refreshAll(); }, REFRESH_MS);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshAll(); });
