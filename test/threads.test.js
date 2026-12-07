import { test } from 'node:test';
import assert from 'node:assert/strict';
import { titlePrefix, groupThreads } from '../src/panels/threads.js';

const t = (threadId, title, extra = {}) => ({
  threadId, title, status: 'idle', providerInstanceId: 'codex', model: 'm', settled: false,
  parentThreadId: null, updatedAt: '2026-01-01T00:00:00Z', ...extra,
});

test('titlePrefix takes the text before the first separator', () => {
  assert.equal(titlePrefix('ABC-12 · fix login · retry', ' · '), 'ABC-12');
  assert.equal(titlePrefix('Research · cache layer', ' · '), 'Research');
  assert.equal(titlePrefix('no separator here', ' · '), 'Other');
  assert.equal(titlePrefix(' · leading separator', ' · '), 'Other');
  assert.equal(titlePrefix('ABC-12 / custom', ' / '), 'ABC-12');
  assert.equal(titlePrefix(undefined, ' · '), 'Other');
});

test('groupThreads groups by prefix and orders groups by latest update', () => {
  const { groups } = groupThreads([
    t('1', 'ABC-1 · old', { updatedAt: '2026-01-01T00:00:00Z' }),
    t('2', 'Docs · write guide', { updatedAt: '2026-01-03T00:00:00Z' }),
    t('3', 'ABC-1 · newer', { updatedAt: '2026-01-02T00:00:00Z' }),
    t('4', 'loose thread', { updatedAt: '2026-01-04T00:00:00Z' }),
  ]);
  assert.deepEqual(groups.map((g) => g.name), ['Other', 'Docs', 'ABC-1']);
  assert.deepEqual(groups[2].threads.map((x) => x.threadId), ['3', '1']);
});

test('settled threads are hidden by default and counted', () => {
  const input = [t('1', 'A · open'), t('2', 'A · done', { settled: true })];
  const hidden = groupThreads(input);
  assert.equal(hidden.hiddenSettled, 1);
  assert.deepEqual(hidden.groups[0].threads.map((x) => x.threadId), ['1']);
  const shown = groupThreads(input, { showSettled: true });
  assert.equal(shown.groups[0].threads.length, 2);
});

test('child threads nest under their parent, even with a different prefix', () => {
  const { groups } = groupThreads([
    t('p', 'ABC-7 · main'),
    t('c1', 'ABC-7 · review · Codex', { parentThreadId: 'p', updatedAt: '2026-01-01T00:00:00Z' }),
    t('c2', 'Research · side', { parentThreadId: 'p', updatedAt: '2026-01-02T00:00:00Z' }),
    t('c3', 'ABC-7 · settled child', { parentThreadId: 'p', settled: true }),
  ]);
  assert.equal(groups.length, 1);
  const [parent] = groups[0].threads;
  assert.equal(parent.threadId, 'p');
  assert.deepEqual(parent.children.map((c) => c.threadId), ['c2', 'c1']);
});

test('a child whose parent is not in the list is shown at the top level', () => {
  const { groups } = groupThreads([t('c', 'ABC-9 · orphan', { parentThreadId: 'missing' })]);
  assert.equal(groups[0].threads[0].threadId, 'c');
});

test('a settled parent hides its children too', () => {
  const r = groupThreads([
    t('p', 'A · parent', { settled: true }),
    t('c', 'A · child', { parentThreadId: 'p' }),
  ]);
  assert.equal(r.groups.length, 0);
  assert.equal(r.hiddenSettled, 1);
});
