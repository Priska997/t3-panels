# t3-panels

Side panels for [T3 Code](https://t3.codes): a thread board grouped by title prefix, and usage meters for Claude, Codex and Antigravity. It runs as a small local web server that T3 opens in its right-hand Browser panel.

<img src="docs/screenshot.png" alt="t3-panels with usage meters above threads grouped by ticket" width="480">

<sub>Screenshot uses made-up threads and usage numbers.</sub>

## Why

When you run many agent threads across several providers, the T3 sidebar gets long. A thread list sorted only by time makes it hard to see which threads belong to the same ticket or topic, which ones are still running, and how much quota each provider has left.

T3 Code has no plugin API, but it can open a URL in its Browser panel when a project script starts (`previewUrl` with `autoOpenPreview` in `t3.json`, desktop app only). t3-panels uses that hook. Threads from every provider show up in one place, because the data comes from the `t3` CLI rather than from any one provider.

## Panels

- **Usage**: one meter per provider, showing its most-used rate window and the time until it resets. Hover a meter to see every window. Data comes from the [CodexBar](https://github.com/steipete/CodexBar) CLI (`codexbar usage --format json`), cached for 60 seconds. A provider that reports an error shows "unavailable". Without `codexbar` on your `PATH` the panel is hidden.
- **Threads**: threads from `t3 thread list --json`, grouped by the part of the title before the first ` · ` (for example `ABC-123 · Fix login` goes under `ABC-123`). Titles without the separator go under "Other". Each row shows status, provider and model, last update, open/total PR count and pending background tasks, and opens the thread when clicked. Settled threads and sub-threads are hidden by default; toggles in the toolbar show them. Sub-threads are nested under their parent.

The page refreshes every 10 seconds while visible and follows the system light/dark setting. It is laid out for a 360–600px wide panel.

## Requirements

- Node.js 20 or newer
- The T3 Code desktop app, with the `t3` CLI on your `PATH`
- Optional: `codexbar` on your `PATH` for the usage meters

t3-panels has no runtime dependencies.

## Install and run

```sh
npx github:Priska997/t3-panels
# or from a clone
node bin/t3-panels.js
```

Then open <http://127.0.0.1:4310>.

| Option | Default | Meaning |
| --- | --- | --- |
| `--port <n>` | `4310` (or `$T3_PANELS_PORT`) | Port to listen on |
| `--project <path or id>` | current directory | T3 project to list threads from. Repeat to merge several projects. |
| `--separator <str>` | `" · "` | Separator that ends a title prefix |

## Use it inside T3 Code

Add a script to the project's `t3.json` (see [`t3.json`](./t3.json) in this repository):

```json
{
  "$schema": "https://t3.codes/schema/t3.json",
  "scripts": [
    {
      "name": "Panels",
      "command": "npx github:Priska997/t3-panels --port 4310",
      "icon": "play",
      "previewUrl": "http://127.0.0.1:4310",
      "autoOpenPreview": true
    }
  ]
}
```

Run the "Panels" script from the T3 scripts menu. T3 starts the server in a terminal at the project root, so threads of that project are listed, and opens the page in the Browser panel. To run from a clone instead, set `command` to `node /path/to/t3-panels/bin/t3-panels.js --port 4310`.

## Add a panel

A panel is two small modules with the same `id`.

1. **Server**: create `src/panels/<id>.js` exporting `id` and `async load(config, query)`. `config` holds the command-line options (`port`, `projects`, `separator`); `query` is the request's `URLSearchParams`. Return JSON-serializable data; it is served at `GET /api/<id>`. Thrown errors become a `502` with `{ error }`. Use `execJson` from `src/exec.js` to call a CLI. Return only the fields the page needs.
2. **Page**: create `public/panels/<id>.js` exporting `id` and `render(root, data, refresh)`. Build DOM with `el()` from `public/dom.js`, which always inserts text as text nodes; do not use `innerHTML` with data. Use `safeHref()` for links. Optionally export `query()` returning a query string for the API call.
3. Register the server module in `src/panels/index.js`, the page module in `public/app.js`, and add `<div id="panel-<id>"></div>` to `public/index.html`.
4. Put pure data shaping in an exported function and add a `node:test` file under `test/` with made-up data.

Run tests with `npm test`.

## Security

- The server listens on `127.0.0.1` only and answers only requests whose `Host` header is `127.0.0.1:<port>` or `localhost:<port>`, so other websites cannot read your thread list through DNS rebinding.
- It is read-only. It runs `t3 thread list` and `codexbar usage` and nothing that changes threads or settings. It accepts only `GET` and `HEAD`.
- The page renders all thread text as plain text and sends a restrictive Content-Security-Policy.
- Account details that CodexBar returns, such as email addresses, are dropped on the server and never reach the page.

## License

[MIT](LICENSE)
