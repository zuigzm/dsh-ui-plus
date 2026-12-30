import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createController } from '../window-memory/controller.js';
import { restoreBounds, screenFor, validBounds } from '../window-memory/geometry.js';
import { createWindowService } from '../window-memory/host.js';
import { openStore } from '../window-memory/store.js';

const primary = { id: 'A', primary: true, x: 0, y: 40, width: 1920, height: 1040, dpi: 96 };
const second = { id: 'B', x: -2560, y: 0, width: 2560, height: 1400, dpi: 144 };
const normal = { x: 100, y: 80, width: 960, height: 680, maximized: false, screen: primary };
const options = { position: true, size: true, display: true, maximized: true };

test('按工作区偏移和新显示器 DPI 还原普通窗口，正确处理负坐标', () => {
  const saved = { ...normal, screen: { ...primary, id: 'B' }, maximized: true };
  const target = restoreBounds(saved, normal, [primary, second], options);
  assert.deepEqual(target, { x: -2410, y: 60, width: 1440, height: 1020, maximized: true });
  assert.equal(screenFor(target, [primary, second]), second);
  assert.equal(restoreBounds(saved, normal, [primary, second], { ...options, display: false }).x, 100);
});

test('断屏时在主屏居中，缩小分辨率时不越界，重置采用 DSH 默认尺寸', () => {
  const saved = { ...normal, x: -2000, screen: second };
  const restored = restoreBounds(saved, normal, [primary], options);
  assert.equal(restored.x, (primary.width - restored.width) / 2);
  const small = { ...primary, width: 820, height: 640 };
  assert.deepEqual(restoreBounds(normal, normal, [small], options), { x: 0, y: 40, width: 820, height: 640, maximized: false });
  assert.deepEqual(restoreBounds(null, normal, [primary], options, true), { x: 320, y: 150, width: 1280, height: 820, maximized: false });
  assert.equal(restoreBounds({ ...normal, width: -1 }, normal, [primary], options), null);
  assert.equal(validBounds({ ...normal, x: Infinity }), false);
});

test('记忆选项分别控制位置、尺寸与最大化', () => {
  const saved = { ...normal, x: 480, width: 1200, maximized: true };
  const restore = prefs => restoreBounds(saved, normal, [primary], { ...options, ...prefs });
  assert.equal(restore({ size: false }).width, normal.width);
  assert.equal(restore({ position: false }).x, normal.x);
  assert.equal(restore({ maximized: false }).maximized, false);
});

test('首次导入独立版状态，保留旧记录，独立守护运行时不写入', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dcc-win-'));
  const old = join(dir, 'dsh-window-keeper');
  mkdirSync(old);
  const legacy = join(old, 'window-state.json');
  const state = '\uFEFF' + JSON.stringify(normal);
  writeFileSync(legacy, state);
  writeFileSync(join(old, 'keeper.pid'), JSON.stringify({ pid: process.pid }));
  const paused = openStore(dir);
  assert.ok(paused.conflict());
  assert.equal(paused.get(0), undefined);
  writeFileSync(join(old, 'keeper.pid'), '{}');
  const store = openStore(dir);
  assert.equal(store.get(0).x, 100);
  store.save(0, { ...normal, x: 245 });
  assert.equal(openStore(dir).get(0).x, 245);
  assert.equal(readFileSync(legacy, 'utf8'), state);
});

function mock(states = []) {
  const windows = new Map([[1, normal]]);
  const saved = [], moves = [], timers = new Map();
  let event, off = false, conflict = false;
  const clock = {
    setTimeout(fn) { timers.set(fn, fn); return fn; },
    clearTimeout(id) { timers.delete(id); },
  };
  const native = {
    windows: () => [...windows.keys()], screens: () => [primary], read: id => windows.get(id),
    watch(fn) { event = fn; return () => { off = true; }; },
    restore(id, target) { moves.push(id); windows.set(id, { ...target, screen: primary }); return true; },
  };
  const store = { conflict: () => conflict, get: index => states[index],
    save(index, state) { states[index] = state; saved.push(index); } };
  const controller = createController(native, store, options, clock);
  return { windows, event, saved, moves, timers, controller, stopped: () => off, conflict: () => { conflict = true; },
    flush() { for (const fn of [...timers.keys()]) { timers.delete(fn); fn(); } } };
}

test('启动还原仅一次，忽略首帧和最小化，拖动结束只保存一次', () => {
  const app = mock([{ ...normal, x: 30 }]);
  app.event(1, 0x800b);
  app.flush();
  assert.deepEqual(app.moves, [1]);
  assert.deepEqual(app.saved, []);
  app.event(1, 0x16);
  app.event(1, 0x17);
  app.event(1, 0x8002);
  app.flush();
  assert.deepEqual(app.moves, [1]);
  app.event(1, 0x0a);
  app.windows.set(1, { ...normal, x: 150 });
  for (let i = 0; i < 20; i++) app.event(1, 0x800b);
  assert.equal(app.timers.size, 0);
  app.event(1, 0x0b);
  app.flush();
  assert.deepEqual(app.saved, [0]);
  app.event(1, 0x800b);
  app.controller.stop();
  assert.ok(app.stopped());
  assert.equal(app.timers.size, 0);
});

test('多个窗口分开保存，窗口重建时复用空位，检测到独立版后暂停', () => {
  const app = mock();
  app.windows.set(2, { ...normal, x: 250 });
  app.event(2, 0x8002);
  app.flush();
  assert.deepEqual(app.saved, [0, 1]);
  app.windows.delete(1);
  app.event(1, 0x8001);
  app.windows.set(3, { ...normal, x: 450 });
  app.event(3, 0x8002);
  app.flush();
  assert.equal(app.windows.get(3).x, 100);
  assert.equal(app.windows.get(2).x, 250);
  app.conflict();
  assert.equal(app.controller.status('reset').error, 'conflict');
  assert.deepEqual(app.moves, [3]);
  app.controller.stop();
});

test('接口仅接受固定动作和布尔开关，序列化请求并在停用时释放线程', async () => {
  const messages = [];
  const service = createWindowService(() => {
    const worker = new EventEmitter();
    worker.unref = () => {};
    worker.postMessage = msg => {
      messages.push(msg);
      queueMicrotask(() => worker.emit('message', { id: msg.id, result: { state: { screen: { id: 'private' } } }, closing: msg.action === 'stop' }));
    };
    return worker;
  });
  const request = (action, prefs = options) => service.fetch(new Request('http://localhost/api/dsh-ui-plus/window-memory', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, options: prefs, pid: 123 }),
  }));
  assert.equal((await request('invalid')).status, 400);
  assert.equal((await request('sync', { ...options, position: 12 })).status, 400);
  const snapshot = await (await request('sync')).json();
  assert.equal(snapshot.state.screen.id, undefined);
  await service.dispose();
  assert.deepEqual(messages.map(m => m.action), ['sync', 'stop']);
  assert.equal(messages[0].pid, undefined);
  assert.equal((await (await request('save')).json()).error, 'stopped');
});
