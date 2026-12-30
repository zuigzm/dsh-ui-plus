import { restoreBounds } from './geometry.js';

const DESTROY = 0x8001, SHOW = 0x8002, HIDE = 0x8003, LOCATION = 0x800b, NAME = 0x800c;
const MOVE_START = 0x000a, MOVE_END = 0x000b, MINIMIZE = 0x0016, RESTORE = 0x0017;

// 不跨重启保存 HWND。多个合格窗口按出现顺序占用独立的位置记录。
export function createController(native, store, options, clock = globalThis) {
  const tracked = new Map();
  let stopped = false;
  let stopHook;
  let discovery;
  let problem;
  function safe(fn) {
    try { fn(); } catch (error) { problem = error.code ? 'storage' : 'native'; }
  }
  function defer(entry, fn, ms) {
    clock.clearTimeout(entry.timer);
    entry.timer = clock.setTimeout(() => {
      if (!stopped && tracked.get(entry.hwnd) === entry) safe(fn);
    }, ms);
  }
  function canWrite() {
    if (!store.conflict()) return true;
    problem = 'conflict';
    return false;
  }
  function save(entry, state) {
    if (!state || !canWrite()) return false;
    store.save(entry.index, state);
    problem = undefined;
    return true;
  }
  function sample(entry) {
    if (entry.dragging || entry.restoring) return;
    const state = native.read(entry.hwnd);
    if (!state || JSON.stringify(state) === JSON.stringify(entry.last)) return;
    if (save(entry, state)) entry.last = state;
  }
  function apply(entry, reset = false) {
    const screens = native.screens();
    const current = native.read(entry.hwnd, screens);
    if (!current || entry.dragging || !canWrite()) return false;
    const target = restoreBounds(store.get(entry.index), current, screens, options, reset);
    if (!target) return false;
    entry.restoring = true;
    let attempts = 0;
    function verify() {
      const state = native.read(entry.hwnd);
      const matches = state && state.maximized === target.maximized && ['x', 'y', 'width', 'height'].every(k => Math.abs(state[k] - target[k]) <= 4);
      if (state && !matches && attempts++ === 0 && canWrite() && native.restore(entry.hwnd, target)) {
        defer(entry, verify, 250);
        return;
      }
      entry.restoring = false;
      entry.last = state || current;
      if (matches && reset) save(entry, state);
      if (!matches) problem = 'restore';
    }
    if (!native.restore(entry.hwnd, target)) {
      entry.restoring = false;
      problem = 'restore';
      return false;
    }
    problem = undefined;
    defer(entry, verify, 250);
    return true;
  }
  function discover() {
    if (stopped) return;
    for (const hwnd of native.windows()) {
      if (tracked.has(hwnd)) continue;
      const state = native.read(hwnd);
      if (!state) continue;
      const used = new Set([...tracked.values()].map(item => item.index));
      let index = 0;
      while (used.has(index)) index++;
      const entry = { hwnd, index, last: state };
      tracked.set(hwnd, entry);
      if (store.get(index)) apply(entry);
      else save(entry, state);
    }
  }
  function onEvent(hwnd, type) {
    if (stopped) return;
    const entry = tracked.get(hwnd);
    if (!entry) {
      if (type === SHOW || type === NAME || type === RESTORE || type === LOCATION) {
        // 不在原生回调中执行枚举或磁盘访问。合并启动时连续的窗口事件。
        if (!discovery) discovery = clock.setTimeout(() => {
          discovery = null;
          safe(discover);
        }, 120);
      }
      return;
    }
    if (type === DESTROY) {
      clock.clearTimeout(entry.timer);
      tracked.delete(hwnd);
    } else if (type === MOVE_START || type === HIDE || type === MINIMIZE) {
      clock.clearTimeout(entry.timer);
      entry.restoring = false;
      entry.dragging = type === MOVE_START;
    } else if (type === MOVE_END) {
      entry.dragging = false;
      defer(entry, () => sample(entry), 60);
    } else if (type === LOCATION && !entry.dragging && !entry.restoring) {
      defer(entry, () => sample(entry), 300);
    }
  }
  function status(action = 'status') {
    if (stopped) return { error: 'stopped' };
    if (!canWrite()) return { error: 'conflict' };
    if (problem === 'conflict') problem = undefined;
    const hwnd = native.windows().find(h => tracked.has(h));
    const entry = tracked.get(hwnd);
    if (!entry) return { error: 'waiting' };
    const state = native.read(hwnd);
    if (!state) return { error: 'waiting' };
    if (['save', 'restore', 'reset'].includes(action) && (entry.dragging || entry.restoring)) return { error: 'busy' };
    if (action === 'save' && save(entry, state)) entry.last = state;
    if (action === 'restore' || action === 'reset') {
      if (!apply(entry, action === 'reset')) return { error: problem || 'empty' };
    }
    return { error: problem, running: true, state: entry.restoring ? native.read(hwnd) || state : state, saved: !!store.get(entry.index) };
  }
  function stop() {
    stopped = true;
    stopHook?.();
    clock.clearTimeout(discovery);
    for (const entry of tracked.values()) clock.clearTimeout(entry.timer);
    tracked.clear();
  }
  if (store.conflict()) throw new Error('conflict');
  try {
    stopHook = native.watch(onEvent);
    discover();
  } catch (error) { stop(); throw error; }
  return { status, stop, configure(next) { options = next; } };
}
