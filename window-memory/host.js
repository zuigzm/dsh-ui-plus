import { Worker } from 'node:worker_threads';
import { homedir } from 'node:os';
import { join } from 'node:path';

const actions = new Set(['sync', 'status', 'save', 'restore', 'reset', 'stop']);
const keys = ['position', 'size', 'maximized', 'display'];

// Host 固定父进程与存储目录，前端只能发送有限的动作和布尔选项。
export function createWindowService(startWorker) {
  let worker;
  let disposed = false;
  let nextId = 0;
  let tail = Promise.resolve();

  function execute(action, options) {
    if (disposed && action !== 'stop') return { error: 'stopped' };
    if (!worker && action === 'stop') return { running: false };
    if (!worker) {
      const current = startWorker();
      worker = current;
      current.on('error', () => { if (worker === current) worker = undefined; });
      current.on('exit', () => { if (worker === current) worker = undefined; });
      current.unref();
    }
    const current = worker;
    const id = ++nextId;
    return new Promise(resolve => {
      const finish = (result, closing = false) => {
        clearTimeout(timeout);
        current.off('message', message);
        current.off('exit', failed);
        current.off('error', failed);
        if (closing && worker === current) worker = undefined;
        resolve(result);
      };
      const message = reply => { if (reply.id === id) finish(reply.result, reply.closing); };
      const failed = () => finish({ error: 'native' }, true);
      const timeout = setTimeout(() => { current.terminate(); failed(); }, 8000);
      current.on('message', message);
      current.once('exit', failed);
      current.once('error', failed);
      current.postMessage({ id, action, options });
    });
  }

  function run(action, options) {
    tail = tail.then(() => execute(action, options)).catch(() => ({ error: 'native' }));
    return tail;
  }
  async function fetch(request) {
    const reply = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
    if (request.method !== 'POST' || !/^application\/json(?:;|$)/i.test(request.headers.get('content-type') || '')) {
      return reply({ error: 'invalid' }, 400);
    }
    const body = await request.json().catch(() => null);
    if (!actions.has(body?.action) || (body.action !== 'stop' && keys.some(key => typeof body.options?.[key] !== 'boolean'))) {
      return reply({ error: 'invalid' }, 400);
    }
    const options = Object.fromEntries(keys.map(key => [key, body.options?.[key]]));
    const result = await run(body.action, options);
    if (result.state?.screen) delete result.state.screen.id;
    return reply(result);
  }
  return { fetch, dispose() { disposed = true; return run('stop'); } };
}

export function installWindowMemory(ctx) {
  if (process.platform !== 'win32' || !/[\\/]dsh-desktop-host[\\/]lib[\\/]index\.js$/i.test(process.argv[1] || '')) return;
  ctx.inject(['connection'], scope => {
    const service = createWindowService(() => new Worker(new URL('./worker.js', import.meta.url), {
      workerData: { pid: process.ppid, local: process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local') },
    }));
    scope.effect(() => () => service.dispose(), 'dsh-ui-plus: window memory');
    scope.connection.fetch.register({
      path: '/api/dsh-ui-plus/window-memory', methods: ['POST'], requestBody: 'buffered', fetch: service.fetch,
    });
  });
}
