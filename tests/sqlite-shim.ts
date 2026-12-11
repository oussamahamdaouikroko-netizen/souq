/**
 * Vite does not recognise the `node:sqlite` builtin (added in Node 22.5),
 * so tests load it through createRequire instead of the bundler.
 */
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const sqlite = require('node:sqlite') as typeof import('node:sqlite');

export const DatabaseSync = sqlite.DatabaseSync;
export default sqlite;
