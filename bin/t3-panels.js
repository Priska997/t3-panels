#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { createServer, HOST } from '../src/server.js';

const HELP = `Usage: t3-panels [options]

Serve T3 Code side panels on http://${HOST}:<port>.

Options:
  --port <n>          Port to listen on (default 4310, or $T3_PANELS_PORT)
  --project <path>    T3 project id or a path inside it. Repeat for several
                      projects. Defaults to the current directory.
  --separator <str>   Title prefix separator for grouping (default " · ")
  -h, --help          Show this help
`;

let values;
try {
  ({ values } = parseArgs({
    options: {
      port: { type: 'string' },
      project: { type: 'string', multiple: true },
      separator: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  }));
} catch (err) {
  console.error(`${err.message}\n\n${HELP}`);
  process.exit(2);
}
if (values.help) {
  process.stdout.write(HELP);
  process.exit(0);
}

const port = Number(values.port ?? process.env.T3_PANELS_PORT ?? 4310);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error(`Invalid port: ${values.port}`);
  process.exit(2);
}

const config = {
  port,
  projects: values.project?.length ? values.project : [process.cwd()],
  separator: values.separator ?? ' · ',
};

const server = createServer(config);
server.on('error', (err) => {
  console.error(err.code === 'EADDRINUSE' ? `Port ${port} is already in use. Try --port.` : err.message);
  process.exit(1);
});
server.listen(port, HOST, () => {
  console.log(`t3-panels listening on http://${HOST}:${port}`);
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
