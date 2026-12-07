// Thread board panel: threads grouped by title prefix.
import { el, safeHref, relativeTime, storage } from '../dom.js';

export const id = 'threads';

const state = {
  showSettled: storage.get('t3p.showSettled', false),
  showChildren: storage.get('t3p.showChildren', false),
  collapsed: new Set(storage.get('t3p.collapsed', [])),
};

export function query() {
  return state.showSettled ? '?settled=1' : '';
}

function row(t, isChild) {
  const href = safeHref(t.link);
  const prs = t.openPullRequestCount
    ? `PR ${t.openPullRequestCount}/${t.pullRequestCount}`
    : (t.pullRequestCount ? `PR ${t.pullRequestCount}` : null);
  const meta = [
    t.provider && (t.model ? `${t.provider} · ${t.model}` : t.provider),
    relativeTime(t.updatedAt),
  ].filter(Boolean).join(' · ');
  const title = el('span', { class: 'title' }, t.pinned ? '📌 ' : '', t.title || '(untitled)');
  return el('li', { class: `thread${isChild ? ' child' : ''}${t.settled ? ' settled' : ''}` },
    el(href ? 'a' : 'div', { class: 'thread-main', href, target: href && '_blank', rel: href && 'noopener noreferrer' },
      el('div', { class: 'line1' },
        el('span', { class: `status s-${t.status}`, title: t.status }, t.status),
        title),
      el('div', { class: 'line2' },
        el('span', { class: 'meta' }, meta),
        prs && el('span', { class: 'badge' }, prs),
        t.backgroundTasks ? el('span', { class: 'badge' }, `bg ${t.backgroundTasks}`) : null,
        t.children.length && !state.showChildren
          ? el('span', { class: 'badge muted' }, `+${t.children.length} sub`) : null)));
}

function toggle(label, key, rerender) {
  return el('label', { class: 'toggle' },
    el('input', {
      type: 'checkbox',
      checked: state[key],
      onchange: (e) => { state[key] = e.target.checked; storage.set(`t3p.${key}`, state[key]); rerender(key); },
    }),
    label);
}

export function render(root, data, refresh) {
  const total = data.groups.reduce((n, g) => n + g.threads.length, 0);
  const rerender = (key) => (key === 'showSettled' ? refresh() : render(root, data, refresh));
  const toolbar = el('div', { class: 'toolbar' },
    el('span', { class: 'count' }, `${total} threads`,
      data.hiddenSettled && !state.showSettled ? ` · ${data.hiddenSettled} settled hidden` : ''),
    toggle('Settled', 'showSettled', rerender),
    toggle('Sub-threads', 'showChildren', rerender));

  const groups = data.groups.map((g) => {
    const collapsed = state.collapsed.has(g.name);
    const header = el('button', {
      class: 'group-head',
      'aria-expanded': String(!collapsed),
      onclick: () => {
        if (collapsed) state.collapsed.delete(g.name); else state.collapsed.add(g.name);
        storage.set('t3p.collapsed', [...state.collapsed]);
        render(root, data, refresh);
      },
    }, el('span', { class: 'caret' }, collapsed ? '▸' : '▾'), el('span', { class: 'group-name' }, g.name),
    el('span', { class: 'group-count' }, String(g.threads.length)));
    const items = collapsed ? [] : g.threads.flatMap((t) => [
      row(t, false),
      ...(state.showChildren ? t.children.map((c) => row(c, true)) : []),
    ]);
    return el('section', { class: 'group' }, header, items.length ? el('ul', {}, items) : null);
  });

  root.replaceChildren(toolbar, ...(groups.length ? groups : [el('p', { class: 'empty' }, 'No threads.')]));
}
