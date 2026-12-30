import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { validBounds } from './geometry.js';

function readJSON(file) {
  try { return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); }
  catch (error) {
    if (error.code === 'ENOENT' || error instanceof SyntaxError) return null;
    throw error;
  }
}

export function openStore(local) {
  const folder = join(local, 'dsh-ui-plus');
  const file = join(folder, 'window-state.json');
  const legacy = join(local, 'dsh-window-keeper');
  const states = [];
  function conflict() {
    const pid = readJSON(join(legacy, 'keeper.pid'))?.pid;
    if (!Number.isSafeInteger(pid) || pid <= 0) return false;
    try { process.kill(pid, 0); return true; }
    catch (error) { return error.code === 'EPERM'; }
  }
  function save(index, state) {
    const next = states.slice();
    next[index] = state;
    mkdirSync(folder, { recursive: true });
    const temp = `${file}.${process.pid}.tmp`;
    writeFileSync(temp, JSON.stringify({ version: 1, windows: next }, null, 2) + '\n', { mode: 0o600 });
    renameSync(temp, file);
    states[index] = state;
  }
  if (existsSync(file)) {
    const data = readJSON(file);
    if (data?.version === 1 && Array.isArray(data.windows)) {
      for (const state of data.windows) states.push(validBounds(state) ? state : null);
    }
  } else if (!conflict()) {
    const old = readJSON(join(legacy, 'window-state.json'));
    if (validBounds(old)) {
      const { x, y, width, height, maximized } = old;
      save(0, { x, y, width, height, maximized });
    }
  }
  return { conflict, save, get: index => states[index] };
}
