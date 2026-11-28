import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const web = fileURLToPath(new URL('../dist/client/', import.meta.url));
const windows = fileURLToPath(new URL('../resources/app/client/', import.meta.url));

function clientFiles(directory) {
  return readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => path.relative(directory, path.join(entry.parentPath, entry.name)))
    .sort();
}

test('the browser and Windows ship identical game client files', () => {
  const files = clientFiles(web);
  assert.deepEqual(clientFiles(windows), files);
  for (const file of files) {
    assert.ok(readFileSync(path.join(web, file)).equals(readFileSync(path.join(windows, file))), file);
  }
});
