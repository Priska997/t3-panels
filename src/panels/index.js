// Server-side panel registry. Each panel module exports `id` and
// `load(config, query)`, which returns JSON served at /api/<id>.
import * as usage from './usage.js';
import * as threads from './threads.js';

export const panels = [usage, threads];
