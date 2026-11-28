import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import display from '../../resources/app/display-window.cjs';

test('the desktop profile restores display preferences and replaces invalid individual values', async t => {
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'shadow-mandate-display-'));
  const file = path.join(profile, 'display.json');
  t.after(async () => { await fs.rm(file, { force: true }); await fs.rmdir(profile); });
  const defaults = { windowMode: 'windowed', resolution: 'auto', frameLimit: 'monitor' };
  assert.deepEqual(display.readDisplaySettings(profile), defaults);
  const values = { windowMode: 'fullscreen', resolution: '2560x1440', frameLimit: '120' };
  await fs.writeFile(file, JSON.stringify(values));
  assert.deepEqual(display.readDisplaySettings(profile), values);
  await fs.writeFile(file, JSON.stringify({ ...values, resolution: 'invalid', frameLimit: 0 }));
  assert.deepEqual(display.readDisplaySettings(profile), { ...defaults, windowMode: 'fullscreen' });
  await fs.writeFile(file, 'corrupt');
  assert.deepEqual(display.readDisplaySettings(profile), defaults);
});

test('windowed resolution is converted from physical pixels to Windows window units', () => {
  assert.deepEqual(display.windowedSize('1920x1080', 1.5), [1280, 720]);
  assert.deepEqual(display.windowedSize('1280x720', 1), [1280, 720]);
  assert.deepEqual(display.windowedSize('auto', 1.5, [1440, 900]), [1440, 900]);
});
