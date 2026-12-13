// Every engine module loads first, in a fresh process. The engine's import groups (CONTRACT.md) hold only while no member reads
// another member's export at module top level. Such a read fails here with a ReferenceError (`Cannot access 'X' before
// initialization`), even when every other test loads the modules in an order that hides it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const DIR = new URL('../../../server/characters/', import.meta.url);
const MODULES = readdirSync(DIR).filter((file) => file.endsWith('.js') && !file.endsWith('.test.js')).sort();
const CONCURRENCY = 4;

/** Imports one module in a new node process. Returns its stderr: empty when the module loaded cleanly. */
async function loadAlone(file) {
  const url = new URL(file, DIR).href;
  try {
    const { stderr } = await run(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(url)});`]);
    return stderr.trim();
  } catch (error) {
    return (error.stderr || error.message).trim() || `exit code ${error.code}`;
  }
}

test('every engine module loads first in a fresh process, with exit 0 and no stderr', async () => {
  assert.ok(MODULES.length > 60, `found only ${MODULES.length} modules in ${DIR.pathname}`);
  const failures = [];
  for (let start = 0; start < MODULES.length; start += CONCURRENCY) {
    const batch = MODULES.slice(start, start + CONCURRENCY);
    const outputs = await Promise.all(batch.map(loadAlone));
    batch.forEach((file, i) => { if (outputs[i]) failures.push(`${file}: ${outputs[i].split(/\r?\n/).find((line) => /Error/.test(line)) ?? outputs[i]}`); });
  }
  assert.deepEqual(failures, []);
});
