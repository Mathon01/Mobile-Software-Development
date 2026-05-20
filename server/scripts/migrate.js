import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { pool } from '../src/db.js';

const here = dirname(fileURLToPath(import.meta.url));
const schemaPath = resolve(here, '../../database/schema.sql');
const schema = await readFile(schemaPath, 'utf8');

try {
  await pool.query(schema);
  console.log('PostgreSQL schema migrated.');
} finally {
  await pool.end();
}

