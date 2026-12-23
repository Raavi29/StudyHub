import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { openDb } from './db.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT ?? 3001);
const host = process.env.HOST ?? '127.0.0.1';

const db = openDb(path.resolve(process.env.DB_PATH ?? path.join(root, 'data', 'studyhub.db')));
const app = createApp(db, {
  secureCookies: process.env.SECURE_COOKIES === '1',
  staticDir: path.join(root, 'dist'),
});

const server = app.listen(port, host, (err) => {
  if (err) {
    console.error(`Could not start on port ${port}: ${err.message}`);
    process.exit(1);
  }
  console.log(`StudyHub is running at http://localhost:${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => { db.close(); process.exit(0); });
    server.closeIdleConnections();
  });
}
