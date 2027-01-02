const EXEC_HOST = '@deepseek-ai/dsh-client-ui-exec-host';
const WSL_ENV = 'dsh-plugin-wsl-env';

const messageOf = error => {
  const value = error?.diagnostic || error?.message || error?.code || error;
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, 320) : '未知错误';
};

function requestId() {
  return globalThis.crypto?.randomUUID?.() || `dsh-ui-plus-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

async function listBundle(manager, name) {
  if (typeof manager?.listBundles !== 'function') throw new Error('pluginManager 不可用');
  const list = await manager.listBundles({ names: [name] });
  return Array.isArray(list) ? list[0] || null : null;
}

function statusOf(bundle) {
  return {
    name: bundle?.name || null,
    installed: bundle?.installed === true,
    enabled: bundle?.enabled === true,
    availability: bundle?.availability || null,
    version: bundle?.version || null,
    error: bundle?.error ? messageOf(bundle.error) : null,
  };
}

async function check(manager) {
  const [executionHost, wslEnv] = await Promise.all([listBundle(manager, EXEC_HOST), listBundle(manager, WSL_ENV)]);
  return { executionHost: statusOf(executionHost), wslEnv: statusOf(wslEnv) };
}

function failedResult(result) {
  return result?.application === 'failed' || result?.application === 'cancelled' || result?.error;
}

async function enableOrInstall(manager, name, inspectFallback) {
  const bundle = await listBundle(manager, name);
  if (bundle?.enabled && !bundle.error) return { application: 'applied', already: true, restart: false };
  if (bundle?.enabled && bundle.error) throw new Error(messageOf(bundle.error));

  // 已安装（或随 DSH 提供）的 bundle 只需写入启用选择，不需要重新下载。
  if (bundle?.installed || bundle?.availability === 'installation' || bundle?.availability === 'profile') {
    if (typeof manager.setBundleEnabled !== 'function') throw new Error('当前 DSH 不支持启用扩展包');
    const result = await manager.setBundleEnabled(name, true);
    if (failedResult(result)) throw new Error(messageOf(result?.error));
    return { ...result, restart: result?.application === 'restart-required' };
  }

  let spec = bundle?.installTarget?.spec;
  let version = bundle?.installTarget?.version;
  if (!spec && inspectFallback) {
    if (typeof manager.inspect !== 'function') throw new Error('当前 DSH 不支持检查插件来源');
    const inspection = await manager.inspect(name, {});
    if (inspection?.status !== 'accepted' || inspection.bundle !== true || !inspection.name || !inspection.version) {
      const reason = inspection?.reason || inspection?.problem || '未找到可安装的插件';
      const error = new Error(reason);
      error.code = inspection?.problem || 'not-found';
      throw error;
    }
    version = inspection.version;
    spec = `${inspection.name}@${version}`;
    if (inspection.registry) {
      const result = await manager.installBundle(spec, {
        enabled: true, expected: { name: inspection.name, version }, registry: inspection.registry, requestId: requestId(),
      });
      if (failedResult(result)) throw new Error(messageOf(result?.error));
      return { ...result, restart: result?.application === 'restart-required' };
    }
  }
  if (!spec || !version) throw new Error('未找到可安装的插件');
  if (typeof manager.installBundle !== 'function') throw new Error('当前 DSH 不支持安装插件');
  const result = await manager.installBundle(spec, {
    enabled: true, expected: { name, version }, requestId: requestId(),
  });
  if (failedResult(result)) throw new Error(messageOf(result?.error));
  return { ...result, restart: result?.application === 'restart-required' };
}

async function ensureExecutionHost(manager) {
  try {
    return await enableOrInstall(manager, EXEC_HOST, true);
  } catch (error) {
    if (error.code === 'not-found') {
      const wrapped = new Error(`未找到官方 Execution Host 扩展包：${messageOf(error)}`);
      wrapped.code = error.code;
      throw wrapped;
    }
    throw error;
  }
}

async function ensureWslEnv(manager) {
  try {
    return await enableOrInstall(manager, WSL_ENV, true);
  } catch (error) {
    if (error.code === 'not-found' || error.code === 'not-a-bundle') {
      return { application: 'skipped', skipped: true, reason: messageOf(error) };
    }
    throw error;
  }
}

async function install(manager) {
  const executionHost = await ensureExecutionHost(manager);
  let wslEnv;
  try {
    wslEnv = await ensureWslEnv(manager);
  } catch (error) {
    wslEnv = { application: 'failed', error: messageOf(error) };
  }
  const status = await check(manager);
  return {
    ok: true,
    executionHost,
    wslEnv,
    status,
    restart: executionHost.restart === true || wslEnv.restart === true,
  };
}

const autoChecked = new WeakSet();

/**
 * 在 dsh-ui-plus 首次加载时执行一次环境补齐：
 * 只有当前 profile 已安装 dsh-plugin-wsl-env，才检查并安装/启用 Execution Host。
 * 不在这里自动安装 dsh-plugin-wsl-env 本身。
 */
async function autoEnsureExecutionHost(manager, { force = false } = {}) {
  if (!manager) return { skipped: true, reason: 'plugin-manager-unavailable' };
  if (!force && autoChecked.has(manager)) return { skipped: true, reason: 'already-checked' };
  autoChecked.add(manager);
  try {
    const wslEnv = await listBundle(manager, WSL_ENV);
    if (!wslEnv?.installed && !wslEnv?.enabled) return { skipped: true, reason: 'wsl-env-not-installed' };
    const executionHost = await listBundle(manager, EXEC_HOST);
    if (executionHost?.enabled && !executionHost.error) return { skipped: true, reason: 'execution-host-enabled' };
    const result = await ensureExecutionHost(manager);
    return { skipped: false, ...result };
  } catch (error) {
    return { skipped: false, error: messageOf(error) };
  }
}

export function installExecutionHost(ctx) {
  ctx.inject(['connection', 'pluginManager'], scope => {
    const reply = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
    scope.connection.fetch.register({
      path: '/api/dsh-ui-plus/execution-host',
      methods: ['POST'],
      requestBody: 'buffered',
      async fetch(request) {
        if (!/^application\/json(?:;|$)/i.test(request.headers.get('content-type') || '')) {
          return reply({ ok: false, error: 'invalid' }, 400);
        }
        const body = await request.json().catch(() => null);
        if (body?.action === 'check') {
          try { return reply({ ok: true, ...(await check(scope.pluginManager)) }); }
          catch (error) { return reply({ ok: false, error: messageOf(error) }, 502); }
        }
        if (body?.action === 'install') {
          try { return reply(await install(scope.pluginManager)); }
          catch (error) { return reply({ ok: false, error: messageOf(error) }, 502); }
        }
        return reply({ ok: false, error: 'invalid' }, 400);
      },
    });
    // 延迟一拍，等安装/启用的重载流程结束后再检查，避免与 HMR 队列互相等待。
    if (typeof scope.effect === 'function') {
      scope.effect(() => {
        const timer = setTimeout(() => {
          void autoEnsureExecutionHost(scope.pluginManager).then(result => {
            if (result?.error) scope.logger?.warn?.('dsh-ui-plus: automatic Execution Host check failed', result.error);
          });
        }, 250);
        return () => clearTimeout(timer);
      }, 'dsh-ui-plus: automatic Execution Host check');
    }
  });
}

export const _internal = { EXEC_HOST, WSL_ENV, check, ensureExecutionHost, ensureWslEnv, install, autoEnsureExecutionHost };
