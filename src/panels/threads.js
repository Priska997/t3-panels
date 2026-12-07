// Thread board panel: lists T3 threads grouped by title prefix.
import { execJson } from '../exec.js';

export const id = 'threads';

const OTHER = 'Other';

/** The part of `title` before the first `separator`, or "Other". */
export function titlePrefix(title, separator) {
  const text = String(title ?? '');
  const at = separator ? text.indexOf(separator) : -1;
  if (at <= 0) return OTHER;
  return text.slice(0, at).trim() || OTHER;
}

function slim(t) {
  return {
    threadId: t.threadId,
    title: t.title ?? '',
    link: t.link ?? null,
    status: t.status ?? 'unknown',
    provider: t.providerInstanceId ?? null,
    model: t.model ?? null,
    settled: Boolean(t.settled),
    snoozed: Boolean(t.snoozed),
    pinned: Boolean(t.pinned),
    pullRequestCount: t.pullRequestCount ?? 0,
    openPullRequestCount: t.openPullRequestCount ?? 0,
    backgroundTasks: Array.isArray(t.pendingBackgroundTasks) ? t.pendingBackgroundTasks.length : 0,
    updatedAt: t.updatedAt ?? t.createdAt ?? null,
    children: [],
  };
}

const byUpdatedDesc = (a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt));

/**
 * Turn the flat `t3 thread list --json` output into prefix groups.
 * - Child threads (with a parentThreadId present in the list) are nested under
 *   their parent; children whose parent is absent are shown at the top level.
 * - Settled threads are dropped unless `showSettled` is set. A settled parent
 *   is still dropped together with its children.
 * - Groups are ordered by their most recently updated thread; pinned threads
 *   come first within a group.
 */
export function groupThreads(threads, { separator = ' · ', showSettled = false } = {}) {
  const items = new Map();
  for (const raw of threads) {
    if (raw && raw.threadId) items.set(raw.threadId, { raw, node: slim(raw) });
  }
  const roots = [];
  for (const { raw, node } of items.values()) {
    const parent = raw.parentThreadId ? items.get(raw.parentThreadId) : null;
    if (parent) parent.node.children.push(node);
    else roots.push(node);
  }

  const visible = (n) => showSettled || !n.settled;
  const groups = new Map();
  let hiddenSettled = 0;
  for (const node of roots) {
    if (!visible(node)) { hiddenSettled += 1; continue; }
    node.children = node.children.filter(visible).sort(byUpdatedDesc);
    const name = titlePrefix(node.title, separator);
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(node);
  }

  const result = [...groups.entries()].map(([name, list]) => {
    list.sort((a, b) => (b.pinned - a.pinned) || byUpdatedDesc(a, b));
    const latest = list.reduce((m, n) => (String(n.updatedAt) > m ? String(n.updatedAt) : m), '');
    return { name, latest, threads: list };
  });
  result.sort((a, b) => b.latest.localeCompare(a.latest));
  return { groups: result, hiddenSettled };
}

export async function load(config, query) {
  const showSettled = query.get('settled') === '1';
  const lists = await Promise.all(
    config.projects.map((project) => execJson('t3', ['thread', 'list', '--project', project, '--json'])),
  );
  const flat = lists.flatMap((list) => (Array.isArray(list) ? list : []));
  return groupThreads(flat, { separator: config.separator, showSettled });
}
