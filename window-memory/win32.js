import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { screenFor, validBounds } from './geometry.js';

// 只在桌面 Host 的专用工作线程调用，不在 Electron 或 Node 主线程抽取消息。
export function createWin32(pid) {
  const require = createRequire(import.meta.url);
  const resources = join(dirname(process.execPath), 'resources');
  let k;
  for (const base of ['app.asar', 'app.asar.unpacked']) {
    try { k = require(join(resources, base, 'dsh', 'node_modules', 'koffi')); break; }
    catch { /* 解包发行版或不同的宿主布局 */ }
  }
  if (!k) k = require('koffi');
  const user = k.load('user32.dll');
  const kernel = k.load('kernel32.dll');
  const shcore = k.load('shcore.dll');
  const open = kernel.func('uintptr_t __stdcall OpenProcess(uint32_t, int, uint32_t)');
  const close = kernel.func('int __stdcall CloseHandle(uintptr_t)');
  const image = kernel.func('int __stdcall QueryFullProcessImageNameW(uintptr_t, uint32_t, void *, void *)');
  const exe = Buffer.alloc(65536);
  const length = Buffer.alloc(4);
  length.writeUInt32LE(exe.length / 2);
  const processHandle = open(0x1000, 0, pid);
  if (!processHandle) throw new Error('not-desktop');
  try {
    if (!image(processHandle, 0, exe, length) || exe.toString('utf16le', 0, length.readUInt32LE() * 2).toLowerCase() !== process.execPath.toLowerCase()) {
      throw new Error('not-desktop');
    }
  } finally { close(processHandle); }

  const enumWindow = k.proto('int __stdcall WindowCB(uintptr_t, intptr_t)');
  const enumScreen = k.proto('int __stdcall MonitorCB(uintptr_t, uintptr_t, void *, intptr_t)');
  const eventProc = k.proto('void __stdcall WindowEvent(uintptr_t, uint32_t, uintptr_t, int32_t, int32_t, uint32_t, uint32_t)');
  const enumerate = user.func('int __stdcall EnumWindows(WindowCB *, intptr_t)');
  const monitors = user.func('int __stdcall EnumDisplayMonitors(uintptr_t, void *, MonitorCB *, intptr_t)');
  const info = user.func('int __stdcall GetMonitorInfoW(uintptr_t, void *)');
  const device = user.func('int __stdcall EnumDisplayDevicesW(str16, uint32_t, void *, uint32_t)');
  const dpi = shcore.func('int __stdcall GetDpiForMonitor(uintptr_t, int, void *, void *)');
  const threadDpi = user.func('intptr_t __stdcall SetThreadDpiAwarenessContext(intptr_t)');
  const owner = user.func('uint32_t __stdcall GetWindowThreadProcessId(uintptr_t, void *)');
  const parent = user.func('uintptr_t __stdcall GetWindow(uintptr_t, uint32_t)');
  const visible = user.func('int __stdcall IsWindowVisible(uintptr_t)');
  const minimized = user.func('int __stdcall IsIconic(uintptr_t)');
  const maximized = user.func('int __stdcall IsZoomed(uintptr_t)');
  const className = user.func('int __stdcall GetClassNameW(uintptr_t, void *, int)');
  const title = user.func('int __stdcall GetWindowTextW(uintptr_t, void *, int)');
  const rect = user.func('int __stdcall GetWindowRect(uintptr_t, void *)');
  const placement = user.func('int __stdcall GetWindowPlacement(uintptr_t, void *)');
  const show = user.func('int __stdcall ShowWindow(uintptr_t, int)');
  const move = user.func('int __stdcall SetWindowPos(uintptr_t, uintptr_t, int, int, int, int, uint32_t)');
  const setHook = user.func('uintptr_t __stdcall SetWinEventHook(uint32_t, uint32_t, uintptr_t, WindowEvent *, uint32_t, uint32_t, uint32_t)');
  const unhook = user.func('int __stdcall UnhookWinEvent(uintptr_t)');
  const peek = user.func('int __stdcall PeekMessageW(void *, uintptr_t, uint32_t, uint32_t, uint32_t)');
  const dispatch = user.func('intptr_t __stdcall DispatchMessageW(void *)');
  threadDpi(-4); // DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2

  function bounds(buffer, offset = 0) {
    const x = buffer.readInt32LE(offset), y = buffer.readInt32LE(offset + 4);
    return { x, y, width: buffer.readInt32LE(offset + 8) - x, height: buffer.readInt32LE(offset + 12) - y };
  }
  function screens() {
    const result = [];
    monitors(0, null, monitor => {
      const data = Buffer.alloc(104); // MONITORINFOEXW
      data.writeUInt32LE(data.length);
      if (!info(monitor, data)) return 1;
      const name = data.toString('utf16le', 40).split('\0')[0];
      const desc = Buffer.alloc(840); // DISPLAY_DEVICEW
      desc.writeUInt32LE(desc.length);
      const id = device(name, 0, desc, 1) && desc.toString('utf16le', 328, 584).split('\0')[0];
      const scale = Buffer.alloc(4);
      const work = bounds(data, 20), full = bounds(data, 4);
      result.push({ ...work, id: id || name, name, primary: !!(data.readUInt32LE(36) & 1),
        dpi: dpi(monitor, 0, scale, Buffer.alloc(4)) === 0 ? scale.readUInt32LE() : 96,
        dx: work.x - full.x, dy: work.y - full.y });
      return 1;
    }, 0);
    return result;
  }
  function matches(hwnd) {
    const proc = Buffer.alloc(4), text = Buffer.alloc(4096);
    if (!hwnd || !owner(hwnd, proc) || proc.readUInt32LE() !== pid || parent(hwnd, 4)) return false;
    const cls = text.toString('utf16le', 0, className(hwnd, text, 2048) * 2);
    return cls === 'Chrome_WidgetWin_1' && text.toString('utf16le', 0, title(hwnd, text, 2048) * 2).endsWith('DeepSeek Harness');
  }
  function read(hwnd, displays = screens()) {
    if (!matches(hwnd) || !visible(hwnd) || minimized(hwnd) || !displays.length) return null;
    const data = Buffer.alloc(44);
    if (!rect(hwnd, data)) return null;
    const outer = bounds(data);
    const screen = screenFor(outer, displays);
    const max = !!maximized(hwnd);
    let normal = outer;
    if (max) {
      data.writeUInt32LE(data.length);
      if (!placement(hwnd, data)) return null;
      normal = bounds(data, 28);
      normal.x += screen.dx;
      normal.y += screen.dy;
    }
    const state = { ...normal, maximized: max, screen };
    return validBounds(state) ? state : null;
  }
  function windows() {
    const handles = [];
    enumerate(hwnd => { if (matches(hwnd) && visible(hwnd) && !minimized(hwnd)) handles.push(hwnd); return 1; }, 0);
    return handles;
  }
  function restore(hwnd, target) {
    if (!matches(hwnd) || !visible(hwnd) || minimized(hwnd)) return false;
    if (maximized(hwnd)) show(hwnd, 9);
    // 保留 Z 序和焦点，跨 DPI 移动后再由状态机复核尺寸。
    if (!move(hwnd, 0, target.x, target.y, target.width, target.height, 0x0014)) return false;
    if (target.maximized) show(hwnd, 3);
    return true;
  }
  function watch(onEvent) {
    const hooks = [];
    const callback = k.register((_, event, hwnd, objectId, childId) => {
      if (hwnd && objectId === 0 && childId === 0) onEvent(hwnd, event);
    }, k.pointer(eventProc));
    const msg = Buffer.alloc(64);
    let timer;
    function stop() {
      clearInterval(timer);
      for (const handle of hooks) unhook(handle);
      k.unregister(callback);
    }
    try {
      // WINEVENT_OUTOFCONTEXT，仅监听当前桌面实例。注册线程必须处理 Windows 消息。
      peek(msg, 0, 0, 0, 0);
      for (const [min, max] of [[0x000a, 0x000b], [0x0016, 0x0017], [0x8001, 0x8003], [0x800b, 0x800c]]) {
        const hook = setHook(min, max, 0, callback, pid, 0, 0);
        if (!hook) throw new Error('hook');
        hooks.push(hook);
      }
      // 只排空工作线程消息队列，不定时枚举窗口或查询坐标。
      timer = setInterval(() => {
        for (let n = 0; n < 64 && peek(msg, 0, 0, 0, 1); n++) dispatch(msg);
      }, 100);
      return stop;
    } catch (error) { stop(); throw error; }
  }
  return { screens, windows, matches, read, restore, watch };
}
