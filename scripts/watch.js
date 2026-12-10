#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { build } from './build.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT_DIR = path.join(__dirname, '..');
const SRC_DIR = path.join(ROOT_DIR, 'src');
const DEBOUNCE_DELAY = 250;

let debounceTimer = null;
let isBuilding = false;
let pendingRebuild = false;

console.log('Watching src/ and manifest.json for changes...');
console.log('Press Ctrl+C to stop.');

function scheduleRebuild(eventType, label) {
  console.log(`Change detected (${eventType}): ${label}`);
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(rebuild, DEBOUNCE_DELAY);
}

async function rebuild() {
  if (isBuilding) {
    pendingRebuild = true;
    return;
  }

  isBuilding = true;
  console.log('Rebuilding extension...');

  try {
    const startTime = Date.now();
    build();
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`Rebuild completed in ${duration}s.`);
  } catch (error) {
    console.error(`Build failed: ${error.message}`);
  } finally {
    isBuilding = false;
    if (pendingRebuild) {
      pendingRebuild = false;
      setImmediate(rebuild);
    }
  }
}

function watchDirectory(dir) {
  fs.watch(dir, { recursive: true }, (eventType, filename) => {
    if (!filename) {
      return;
    }

    if (
      filename.includes('.test.js') ||
      filename.includes('.spec.js') ||
      filename.startsWith('.') ||
      filename.includes('node_modules')
    ) {
      return;
    }

    scheduleRebuild(eventType, path.join('src', filename));
  });
}

watchDirectory(SRC_DIR);

// Watch the repository root so atomic saves that replace manifest.json keep firing events.
fs.watch(ROOT_DIR, (eventType, filename) => {
  if (filename === 'manifest.json') {
    scheduleRebuild(eventType, 'manifest.json');
  }
});

function stopWatcher() {
  clearTimeout(debounceTimer);
  console.log('\nStopping file watcher.');
  process.exit(0);
}

process.on('SIGINT', stopWatcher);
process.on('SIGTERM', stopWatcher);
