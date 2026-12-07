// Usage panel: quota meters per provider, read from the CodexBar CLI.
import { execJson, commandExists } from '../exec.js';

export const id = 'usage';

export const PROVIDERS = ['claude', 'codex', 'antigravity'];
const CACHE_MS = 60_000;
const SLOTS = ['primary', 'secondary', 'tertiary'];

function toWindow(win, label) {
  if (!win || typeof win.usedPercent !== 'number') return null;
  return {
    label: label || (win.windowMinutes ? formatWindow(win.windowMinutes) : 'Usage'),
    usedPercent: Math.max(0, Math.min(100, win.usedPercent)),
    resetsAt: win.resetsAt ?? null,
    windowMinutes: win.windowMinutes ?? null,
  };
}

function formatWindow(minutes) {
  if (minutes % 10080 === 0) return minutes === 10080 ? 'Weekly' : `${minutes / 10080}w`;
  if (minutes % 1440 === 0) return `${minutes / 1440}d`;
  if (minutes % 60 === 0) return `${minutes / 60}h`;
  return `${minutes}m`;
}

/**
 * Parse `codexbar usage --provider <p> --format json` output for one provider.
 * Returns { provider, ok: true, windows: [...] } or { provider, ok: false, error }.
 * Only rate-window numbers are kept; account identity fields are discarded.
 */
export function parseCodexbarUsage(output, provider) {
  const entries = Array.isArray(output) ? output : [output];
  const entry = entries.find((e) => e && e.provider === provider) ?? entries[0];
  if (!entry || typeof entry !== 'object') {
    return { provider, ok: false, error: 'No data' };
  }
  if (entry.error) {
    return { provider, ok: false, error: String(entry.error.message || 'Unavailable') };
  }
  const usage = entry.usage;
  if (!usage || typeof usage !== 'object') {
    return { provider, ok: false, error: 'No usage data' };
  }
  const labels = entry.rateWindowLabels || {};
  const windows = SLOTS.map((slot) => toWindow(usage[slot], labels[slot])).filter(Boolean);
  if (windows.length === 0) {
    return { provider, ok: false, error: 'No usage data' };
  }
  return { provider, ok: true, windows };
}

let cache = null; // { at, value }
let pending = null;

async function fetchAll() {
  if (!(await commandExists('codexbar'))) return { available: false, providers: [] };
  const providers = await Promise.all(PROVIDERS.map(async (provider) => {
    try {
      const out = await execJson('codexbar', ['usage', '--provider', provider, '--format', 'json'], { timeoutMs: 45_000 });
      return parseCodexbarUsage(out, provider);
    } catch (err) {
      return { provider, ok: false, error: err.message };
    }
  }));
  return { available: true, providers };
}

// CodexBar can take 10+ seconds, so concurrent callers share one run, and once
// data exists a stale value is returned immediately while it refreshes.
export async function load() {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.value;
  pending ??= fetchAll()
    .then((value) => { cache = { at: Date.now(), value }; return value; })
    .finally(() => { pending = null; });
  return cache ? cache.value : pending;
}
