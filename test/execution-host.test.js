import assert from 'node:assert/strict';
import test from 'node:test';
import { _internal, installExecutionHost } from '../execution-host.js';

const { EXEC_HOST, WSL_ENV, check, ensureExecutionHost, ensureWslEnv, install, autoEnsureExecutionHost } = _internal;
const bundle = (name, extra = {}) => ({ name, installed: true, enabled: false, availability: 'profile', version: '1.0.0', ...extra });

function manager(options = {}) {
  const calls = [];
  return {
    calls,
    async listBundles({ names }) {
      calls.push(['listBundles', names]);
      const map = options.bundles || {};
      return names.map(name => map[name]).filter(Boolean);
    },
    async setBundleEnabled(name, enabled) {
      calls.push(['setBundleEnabled', name, enabled]);
      return options.enable?.(name, enabled) || { application: 'applied' };
    },
    async installBundle(spec, opts) {
      calls.push(['installBundle', spec, opts]);
      return options.install?.(spec, opts) || { application: 'applied', step: 'install', bundle: spec.split('@')[0], version: opts.expected.version };
    },
    async inspect(name) {
      calls.push(['inspect', name]);
      return options.inspect?.(name) || { status: 'refused', problem: 'not-found', reason: 'not found' };
    },
  };
}

test('检查返回 Execution Host 与 WSL 插件的安装和启用状态', async () => {
  const app = manager({ bundles: {
    [EXEC_HOST]: bundle(EXEC_HOST, { enabled: true, version: '0.4.1' }),
    [WSL_ENV]: bundle(WSL_ENV, { installed: false }),
  } });
  const status = await check(app);
  assert.equal(status.executionHost.enabled, true);
  assert.equal(status.executionHost.version, '0.4.1');
  assert.equal(status.wslEnv.enabled, false);
  assert.equal(status.wslEnv.installed, false);
});

test('已随 DSH 提供但未启用的 Execution Host 直接启用，不重新安装', async () => {
  const app = manager({ bundles: { [EXEC_HOST]: bundle(EXEC_HOST, { installed: false, availability: 'installation' }) } });
  const result = await ensureExecutionHost(app);
  assert.equal(result.application, 'applied');
  assert.deepEqual(app.calls, [
    ['listBundles', [EXEC_HOST]],
    ['setBundleEnabled', EXEC_HOST, true],
  ]);
});

test('缺失的 Execution Host 先 inspect，再按固定版本安装并启用', async () => {
  const app = manager({ inspect: () => ({ status: 'accepted', name: EXEC_HOST, version: '0.4.1', bundle: true, registry: 'https://registry.example/' }) });
  const result = await ensureExecutionHost(app);
  assert.equal(result.application, 'applied');
  const installCall = app.calls.find(call => call[0] === 'installBundle');
  assert.equal(installCall[1], `${EXEC_HOST}@0.4.1`);
  assert.equal(installCall[2].enabled, true);
  assert.deepEqual(installCall[2].expected, { name: EXEC_HOST, version: '0.4.1' });
  assert.equal(installCall[2].registry, 'https://registry.example/');
  assert.ok(installCall[2].requestId);
});

test('已安装但停用的 WSL 插件只启用；缺失且可查询时自动安装', async () => {
  const disabled = manager({ bundles: { [WSL_ENV]: bundle(WSL_ENV) } });
  await ensureWslEnv(disabled);
  assert.deepEqual(disabled.calls, [
    ['listBundles', [WSL_ENV]],
    ['setBundleEnabled', WSL_ENV, true],
  ]);

  const missing = manager({ inspect: () => ({ status: 'accepted', name: WSL_ENV, version: '0.47.0', bundle: true, registry: 'https://registry.example/' }) });
  const result = await ensureWslEnv(missing);
  assert.equal(result.application, 'applied');
  assert.equal(missing.calls.filter(call => call[0] === 'installBundle').length, 1);
});

test('安装流程先启用 Execution Host，再自动安装可用的 WSL 插件并汇总重启状态', async () => {
  const bundles = {};
  const app = manager({
    bundles,
    inspect(name) {
      if (name === EXEC_HOST) return { status: 'accepted', name, version: '0.4.1', bundle: true, registry: 'https://registry.example/' };
      return { status: 'accepted', name, version: '0.47.0', bundle: true, registry: 'https://registry.example/' };
    },
    enable(name) { bundles[name] = bundle(name, { enabled: true }); return { application: 'applied' }; },
    install(spec) {
      const name = spec.startsWith('@') ? `@${spec.slice(1).split('@')[0]}` : spec.split('@')[0];
      bundles[name] = bundle(name, { enabled: true, installed: true });
      return { application: name === EXEC_HOST ? 'restart-required' : 'applied', step: 'install', bundle: name };
    },
  });
  const result = await install(app);
  assert.equal(result.ok, true);
  assert.equal(result.restart, true);
  assert.deepEqual(app.calls.filter(call => call[0] === 'installBundle').map(call => call[1]), [`${EXEC_HOST}@0.4.1`, `${WSL_ENV}@0.47.0`]);
  assert.equal(result.status.executionHost.enabled, true);
  assert.equal(result.status.wslEnv.enabled, true);
});

test('找不到 dsh-plugin-wsl-env 时跳过并保留 Execution Host 安装结果', async () => {
  const bundles = { [EXEC_HOST]: bundle(EXEC_HOST, { enabled: false }) };
  const app = manager({
    bundles,
    enable(name) { bundles[name] = bundle(name, { enabled: true }); return { application: 'applied' }; },
    inspect: () => ({ status: 'refused', problem: 'not-found', reason: 'package not found' }),
  });
  const result = await install(app);
  assert.equal(result.executionHost.application, 'applied');
  assert.equal(result.wslEnv.skipped, true);
  assert.equal(result.status.executionHost.enabled, true);
  assert.equal(app.calls.filter(call => call[0] === 'installBundle').length, 0);
});

test('安装失败会返回错误而不是伪装成功', async () => {
  const app = manager({
    bundles: { [EXEC_HOST]: bundle(EXEC_HOST, { enabled: false }) },
    enable: () => ({ application: 'failed', error: { diagnostic: 'pnpm denied' } }),
  });
  await assert.rejects(() => ensureExecutionHost(app), /pnpm denied/);
  await assert.rejects(() => install(app), /pnpm denied/);
});

test('主机接口校验 action 并调用 pluginManager', async () => {
  let route;
  const app = manager({ bundles: { [EXEC_HOST]: bundle(EXEC_HOST, { enabled: true }) } });
  installExecutionHost({ inject: (deps, fn) => fn({
    connection: { fetch: { register(value) { route = value; } } },
    pluginManager: app,
  }) });
  assert.equal(route.path, '/api/dsh-ui-plus/execution-host');
  const request = async body => {
    const response = await route.fetch(new Request('http://localhost/api/dsh-ui-plus/execution-host', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    }));
    return { status: response.status, body: await response.json() };
  };
  assert.equal((await request({ action: 'unknown' })).status, 400);
  const checked = await request({ action: 'check' });
  assert.equal(checked.status, 200);
  assert.equal(checked.body.executionHost.enabled, true);
});

test('自动补齐：只有 WSL 插件已安装时才检查 Execution Host', async () => {
  const noWsl = manager();
  const skipped = await autoEnsureExecutionHost(noWsl);
  assert.equal(skipped.skipped, true);
  assert.equal(skipped.reason, 'wsl-env-not-installed');
  assert.deepEqual(noWsl.calls, [['listBundles', [WSL_ENV]]]);

  const app = manager({ bundles: {
    [WSL_ENV]: bundle(WSL_ENV, { enabled: false }),
    [EXEC_HOST]: bundle(EXEC_HOST, { enabled: false }),
  } });
  const result = await autoEnsureExecutionHost(app);
  assert.equal(result.skipped, false);
  assert.deepEqual(app.calls, [
    ['listBundles', [WSL_ENV]],
    ['listBundles', [EXEC_HOST]],
    ['listBundles', [EXEC_HOST]],
    ['setBundleEnabled', EXEC_HOST, true],
  ]);
});

test('自动补齐不会重复执行，也不会改动已开启的 Execution Host', async () => {
  const app = manager({ bundles: {
    [WSL_ENV]: bundle(WSL_ENV, { enabled: true }),
    [EXEC_HOST]: bundle(EXEC_HOST, { enabled: true }),
  } });
  const first = await autoEnsureExecutionHost(app);
  assert.equal(first.skipped, true);
  assert.equal(first.reason, 'execution-host-enabled');
  const again = await autoEnsureExecutionHost(app);
  assert.equal(again.reason, 'already-checked');
  assert.equal(app.calls.filter(call => call[0] === 'setBundleEnabled').length, 0);
});

test('自动补齐在 Execution Host 缺失时按 inspect 结果安装', async () => {
  const app = manager({
    bundles: { [WSL_ENV]: bundle(WSL_ENV, { enabled: true }) },
    inspect: () => ({ status: 'accepted', name: EXEC_HOST, version: '0.4.1', bundle: true, registry: 'https://registry.example/' }),
  });
  const result = await autoEnsureExecutionHost(app);
  assert.equal(result.skipped, false);
  assert.equal(app.calls.filter(call => call[0] === 'installBundle').length, 1);
});
