import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { copyWindowsApp, copyWindowsRuntime } from './windows-runtime.mjs';

if (process.platform !== 'win32' || process.arch !== 'x64') {
  throw new Error('Run this build with x64 Node.js on Windows.');
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const source = path.join(root, 'resources', 'app');
const { productName, version } = JSON.parse(fs.readFileSync(path.join(source, 'package.json'), 'utf8'));
const releaseDirectory = path.join(root, 'release');
fs.mkdirSync(releaseDirectory, { recursive: true });
const buildDirectory = fs.mkdtempSync(path.join(releaseDirectory, `windows-x64-${version}-`));
const gameDirectory = path.join(buildDirectory, 'Shadow Mandate 2040');
const resources = path.join(gameDirectory, 'resources');
const packagedApp = path.join(resources, 'app');
const archive = path.join(buildDirectory, 'Shadow-Mandate-2040-Windows-x64.zip');

copyWindowsRuntime(gameDirectory, productName);
copyWindowsApp(source, packagedApp);
fs.copyFileSync(path.join(root, 'LISEZ-MOI.txt'), path.join(gameDirectory, 'LISEZ-MOI.txt'));

console.log(`Application: ${path.join(gameDirectory, `${productName}.exe`)}`);
execFileSync('tar.exe', ['-a', '-cf', archive, '-C', buildDirectory, path.basename(gameDirectory)], { stdio: 'inherit' });
console.log(`Archive: ${archive}`);
