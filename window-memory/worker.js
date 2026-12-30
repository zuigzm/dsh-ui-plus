import { parentPort, workerData } from 'node:worker_threads';
import { createController } from './controller.js';
import { openStore } from './store.js';
import { createWin32 } from './win32.js';

let controller;
parentPort.on('message', ({ id, action, options }) => {
  let result;
  try {
    if (action === 'stop') {
      controller?.stop();
      controller = undefined;
      result = { running: false };
    } else {
      if (!controller) {
        const store = openStore(workerData.local);
        if (store.conflict()) throw new Error('conflict');
        controller = createController(createWin32(workerData.pid), store, options);
      }
      controller.configure(options);
      result = controller.status(action);
    }
  } catch (error) {
    const known = ['conflict', 'not-desktop', 'hook'];
    result = { error: known.includes(error.message) ? error.message : error.code === 'MODULE_NOT_FOUND' ? 'koffi' : error.code ? 'storage' : 'native' };
  }
  if (result.error === 'conflict') {
    controller?.stop();
    controller = undefined;
  }
  parentPort.postMessage({ id, result, closing: !controller });
  if (!controller) parentPort.close();
});
