import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
const ok = value => ({ ok: true, value });
const pkg = (name, options) => ({ name, installed: true, version: '1.0.0', update: 'registry', removable: true, ...options });
const listed = (...versions) => ok({ status: 'listed', registry: 'https://example.invalid/', versions });
const stable = { version: '1.2.0', bundle: true, prerelease: false };
const applied = ok({ step: 'install', result: { application: 'applied' } });
const blocked = ok({ step: 'install', result: { application: 'failed', pendingBuilds: ['dep', 'dep'] } });

// 只挂载更新服务，模拟工具栏和原生 dialog 的按钮。所有管理器接口均为测试替身。
function setup({ bundles = [pkg('a')], versions = () => listed(stable), update = () => applied, answers = [] } = {}) {
  const dialogs = [], calls = [], checked = [];
  const pluginManager = {
    listBundles: async () => ok(bundles),
    listVersions: async name => { checked.push(name); return versions(name); },
    updateBundle: async (...args) => { calls.push(args); return update(...args); },
  };
  const element = () => ({
    dataset: {}, children: [], setAttribute() {}, append(node) { this.children.push(node); },
    remove() { this.removed = true; }, close() {},
    showModal() {
      const [content, actions] = this.children;
      dialogs.push(content.children.map(node => node.textContent).join('\n'));
      const choice = answers.shift() || 0;
      queueMicrotask(() => actions.children[choice].onclick());
    },
  });
  const toolbar = { querySelector: () => refresh, insertBefore(button, anchor) {
    assert.equal(anchor, refresh);
    this.button = button;
  } };
  const refresh = { parentElement: toolbar, querySelector: () => null };
  const document = { documentElement: { dataset: { dccUpdates: 'on' }, getAttribute: () => 'zh' },
    body: element(), createElement: element, querySelector: () => toolbar };
  let dispose;
  const ctx = { effect() {}, slots: { inject() {} }, inject(deps, fn) {
    if (deps.includes('remote:pluginManager')) fn({ remote: { pluginManager }, effect(start) { dispose = start(); } });
  } };
  const window = { __ModuleLoader__: { load({ factory }) { factory(() => ({})).apply(ctx); } } };
  runInNewContext(source, { window, document, MutationObserver: class { observe() {} disconnect() {} } });
  return { dialogs, calls, checked, button: toolbar.button, dispose };
}

test('过滤不可管理来源及非稳定版本，确认前不执行安装', async () => {
  const app = setup({
    bundles: [pkg('a'), pkg('git', { update: 'git' }), pkg('local', { update: 'link' }),
      pkg('builtin', { removable: false }), pkg('system', { availability: 'installation' }), pkg('missing', { installed: false })],
    versions: () => listed({ ...stable, version: '2.0.0', incompatible: {} }, { ...stable, version: '1.9.0', deprecated: '' },
      { ...stable, version: '1.8.0', bundle: false }, { ...stable, version: '1.7.0-beta', prerelease: true }, stable),
  });
  assert.equal(app.checked.length, 0);
  await app.button.onclick();
  assert.deepEqual(app.checked, ['a']);
  assert.match(app.dialogs[0], /1\.0\.0 → 1\.2\.0/);
  assert.equal(app.calls.length, 0);
  assert.equal(app.button.disabled, false);
});

test('批量操作防重入，检查失败和安装失败不影响其余插件，自身最后更新', async () => {
  const app = setup({
    bundles: ['dsh-ui-plus', 'z', 'b', 'a', 'offline'].map(name => pkg(name)), answers: [1],
    versions(name) { if (name === 'offline') throw new Error('network'); return listed(stable); },
    update(name) {
      if (name === 'a') return ok({ step: 'remove', result: { application: 'applied' } });
      if (name === 'b') return ok({ step: 'install', result: { application: 'restart-required' } });
      return applied;
    },
  });
  await Promise.all([app.button.onclick(), app.button.onclick()]);
  assert.deepEqual(app.calls.map(call => call[0]), ['a', 'b', 'z', 'dsh-ui-plus']);
  assert.equal(app.calls[0][2].registry, 'https://example.invalid/');
  assert.equal(new Set(app.calls.map(call => call[2].requestId)).size, 4);
  assert.match(app.dialogs[1], /成功 3 个，未完成 1 个/);
  assert.match(app.dialogs[1], /重启 DSH 后生效\nb/);
  assert.match(app.dialogs[1], /offline · network/);
});

test('只对明确同意的待构建包重试，跳过和回滚失败均不授权', async () => {
  for (const [allow, rollbackFailed] of [[true, false], [false, false], [false, true]]) {
    const app = setup({ answers: [1, Number(allow)], update(name, version, opts) {
      if (rollbackFailed) return ok({ ...blocked.value, restore: { application: 'failed' } });
      return opts.approvedBuilds ? applied : blocked;
    } });
    await app.button.onclick();
    assert.equal(app.calls[0][2].approvedBuilds, undefined);
    assert.equal(app.calls.length, allow ? 2 : 1);
    if (allow) assert.deepEqual([...app.calls[1][2].approvedBuilds], ['dep']);
    if (rollbackFailed) assert.match(app.dialogs[1], /回滚均失败/);
  }
});

test('没有兼容更新或插件被卸载时不发起更新', async () => {
  const empty = setup({ versions: () => listed() });
  await empty.button.onclick();
  assert.match(empty.dialogs[0], /没有可用的兼容更新/);
  const app = setup({ answers: [1] });
  const task = app.button.onclick();
  app.dispose();
  await task;
  assert.equal(app.calls.length, 0);
  assert.equal(app.dialogs.length, 0);
  assert.equal(app.button.removed, true);
});
