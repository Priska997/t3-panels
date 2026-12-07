import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCodexbarUsage } from '../src/panels/usage.js';

test('parses rate windows and keeps labels, dropping identity fields', () => {
  const out = [{
    provider: 'antigravity',
    rateWindowLabels: { primary: 'Model A', secondary: 'Model B' },
    usage: {
      accountEmail: 'someone@example.com',
      identity: { accountEmail: 'someone@example.com' },
      primary: { usedPercent: 12.5, resetsAt: '2026-01-01T05:00:00Z', windowMinutes: 300 },
      secondary: { usedPercent: 40, resetsAt: '2026-01-07T00:00:00Z', windowMinutes: 10080 },
      tertiary: null,
    },
  }];
  const r = parseCodexbarUsage(out, 'antigravity');
  assert.equal(r.ok, true);
  assert.deepEqual(r.windows.map((w) => [w.label, w.usedPercent]), [['Model A', 12.5], ['Model B', 40]]);
  assert.ok(!JSON.stringify(r).includes('example.com'));
});

test('falls back to a window-length label when none is given', () => {
  const r = parseCodexbarUsage([{
    provider: 'claude',
    rateWindowLabels: {},
    usage: { primary: null, secondary: { usedPercent: 120, windowMinutes: 10080 } },
  }], 'claude');
  assert.equal(r.windows[0].label, 'Weekly');
  assert.equal(r.windows[0].usedPercent, 100);
});

test('reports a provider error as unavailable', () => {
  const r = parseCodexbarUsage([{
    provider: 'codex', source: 'auto',
    error: { code: 1, kind: 'provider', message: 'authentication required' },
  }], 'codex');
  assert.deepEqual(r, { provider: 'codex', ok: false, error: 'authentication required' });
});

test('handles empty or malformed output', () => {
  assert.equal(parseCodexbarUsage([], 'claude').ok, false);
  assert.equal(parseCodexbarUsage(null, 'claude').ok, false);
  assert.equal(parseCodexbarUsage([{ provider: 'claude', usage: {} }], 'claude').ok, false);
});
