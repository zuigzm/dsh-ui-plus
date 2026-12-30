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
function setup({ bundles = [pkg('a')], versions = () => listed(stable), update = () => applied, answers = [], market, fetch, inspect } = {}) {
  const dialogs = [], calls = [], checked = [];
  const pluginManager = {
    inspect,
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
    if (market && deps.includes('remote:pluginMarket')) fn({ remote: { pluginMarket: market }, effect(start) { start(); } });
    if (deps.includes('remote:pluginManager')) fn({ remote: { pluginManager }, effect(start) { dispose = start(); } });
  } };
  const window = { __ModuleLoader__: { load({ factory }) { factory(() => ({})).apply(ctx); } } };
  runInNewContext(source, { window, document, fetch, AbortSignal, MutationObserver: class { observe() {} disconnect() {} } });
  return { dialogs, calls, checked, button: toolbar.button, dispose };
}

test('更新确认清单排除内置包，保留单独安装的只读插件', async () => {
  const app = setup({
    bundles: [pkg('a'), pkg('git', { update: 'git' }), pkg('local', { update: 'link' }),
      pkg('protected', { availability: 'profile', removable: false }), pkg('system', { availability: 'installation' }), pkg('missing', { installed: false })],
    versions: () => listed({ ...stable, version: '2.0.0', incompatible: {} }, { ...stable, version: '1.9.0', deprecated: '' },
      { ...stable, version: '1.8.0', bundle: false }, { ...stable, version: '1.7.0-beta', prerelease: true }, stable),
  });
  assert.equal(app.checked.length, 0);
  await app.button.onclick();
  assert.deepEqual(app.checked, ['a']);
  assert.match(app.dialogs[0], /共检查 4 个插件，可批量更新 1 个/);
  for (const name of ['git', 'local', 'protected']) assert.ok(app.dialogs[0].includes(`${name} 1.0.0`));
  assert.doesNotMatch(app.dialogs[0], /missing|system|内置插件/);
  assert.match(app.dialogs[0], /1\.0\.0 → 1\.2\.0/);
  assert.equal(app.calls.length, 0);
  assert.equal(app.button.disabled, false);
});

test('仅有内置插件时不检查版本、不展示内置分组、不发起安装', async () => {
  const app = setup({ bundles: [
    pkg('shipped', { availability: 'installation', installed: false }),
    pkg('builtin', { availability: 'installation', version: undefined, error: { code: 'invalid' } }),
    pkg('optional-bundle', { optional: true, official: true }),
  ] });
  await app.button.onclick();
  assert.equal(app.checked.length, 0);
  assert.equal(app.calls.length, 0);
  assert.match(app.dialogs[0], /没有单独安装的插件\n共检查 0 个插件/);
  assert.doesNotMatch(app.dialogs[0], /内置插件|shipped|builtin|optional-bundle|检查失败/);
});

test('单独安装的已停用、官方和本地插件仍列出状态', async () => {
  const files = [];
  const app = setup({
    bundles: [pkg('disabled', { enabled: false }), pkg('official', { official: true, installTarget: { spec: 'official@2.0.0', version: '2.0.0' } }),
      pkg('shipped', { availability: 'installation', installed: false }), pkg('catalog', { installed: false, availability: 'missing' }),
      pkg('link', { update: undefined, source: 'link:C:/local' }), pkg('archive', { update: undefined, source: 'file:/demo.tgz' }),
      pkg('broken', { availability: 'missing', version: undefined }), pkg('incompatible')],
    versions: name => name === 'disabled' ? listed() : listed({ ...stable, incompatible: {} }),
    inspect: async source => {
      files.push(source);
      return ok({ status: 'refused', problem: source.startsWith('link:') ? 'already-installed' : 'not-a-package', reason: 'archive missing' });
    },
  });
  await app.button.onclick();
  assert.deepEqual(app.checked.sort(), ['disabled', 'incompatible']);
  assert.deepEqual(files.sort(), ['file:/demo.tgz', 'link:C:/local']);
  const [report] = app.dialogs;
  assert.match(report, /共检查 6 个插件，可批量更新 0 个/);
  assert.match(report, /disabled 1.0.0（已停用） · 已是最新/);
  assert.match(report, /official 1.0.0 .*2.0.0/);
  assert.doesNotMatch(report, /shipped|内置插件/);
  assert.match(report, /link 1.0.0 · 本地目录/);
  assert.match(report, /archive · archive missing/);
  assert.match(report, /broken · 安装文件或版本信息缺失/);
  assert.match(report, /incompatible 1.0.0 · 无兼容正式版/);
  assert.doesNotMatch(report, /catalog/);
  assert.equal(app.calls.length, 0);
});

test('Git 跨索引分页精确匹配，只向 DSH 传入已核验的最新正式版提交', async () => {
  const commit = 'a'.repeat(40);
  const spec = `git+https://github.com/example/demo.git#${commit}&path:/plugin`;
  const git = { version: '1.10.0', update: true, source: { type: 'git', commit }, install: { spec }, compatibility: { compatible: true } };
  let listings = 0;
  const queries = [];
  const market = {
    async listIndexes() { listings++; return ok([{ url: 'first' }, { url: 'second' }]); },
    async search(url, query) {
      queries.push(query);
      if (!query.offset) return ok({ entries: [{ name: 'demo-other', versions: [git] }], fetchedAt: 5, nextOffset: 1 });
      const versions = [{ ...git, version: '2.0.0', compatibility: { compatible: false } },
        { ...git, version: '1.12.0-beta.1' }, { ...git, version: '1.11.0', update: false }];
      if (query.text === 'demo') versions.push(url === 'first' ? { ...git, version: '1.9.0' } : git);
      return ok({ entries: [{ name: query.text, versions }], fetchedAt: 5, nextOffset: null });
    },
  };
  const app = setup({ bundles: [pkg('demo', { update: 'git' }), pkg('other', { update: 'git' })], market, answers: [1] });
  await app.button.onclick();
  assert.equal(listings, 1);
  assert.equal(queries.filter(q => q.fetchedAt === 5).length, 4);
  assert.match(app.dialogs[0], /other 1.0.0 · Git 索引无兼容更新/);
  assert.equal(app.calls.length, 1);
  assert.deepEqual(app.calls[0].slice(0, 2), ['demo', '1.10.0']);
  assert.equal(app.calls[0][2].spec, spec);
});

test('无索引也能确认 GitHub 自身升级，失败和压缩包不会进入队列', async () => {
  const requests = [];
  const commit = '497c0a05a7b173cf4f6f025348d5b0232b3e8972';
  const spec = `github:zuigzm/dsh-ui-plus#${commit}`;
  const source = `github:zuigzm/dsh-ui-plus#${'b'.repeat(40)}`;
  const app = setup({
    bundles: [pkg('dsh-ui-plus', { update: 'git', source, version: '0.1.0' }), pkg('zzz'),
      pkg('private', { update: 'git', source: 'git+https://github.com/example/private.git#main' }),
      pkg('tar', { update: undefined, source: 'https://github.com/example/release/archive.tgz' })],
    answers: [1],
    fetch: async (url, options) => {
      const body = JSON.parse(options.body);
      requests.push([url, options.credentials, body.name]);
      if (body.name === 'private') return Response.json({ status: 'failed', message: 'GitHub HTTP 404' }, { status: 502 });
      return Response.json({ status: 'available', version: '0.2.0', commit, spec });
    },
  });
  await app.button.onclick();
  assert.deepEqual(requests, [
    ['/api/dsh-ui-plus/github-update', 'same-origin', 'dsh-ui-plus'],
    ['/api/dsh-ui-plus/github-update', 'same-origin', 'private'],
  ]);
  assert.match(app.dialogs[0], /dsh-ui-plus +0\.1\.0 → 0\.2\.0 · Git 497c0a05/);
  assert.match(app.dialogs[0], /private · GitHub HTTP 404/);
  assert.match(app.dialogs[0], /tar 1.0.0 · 压缩包/);
  assert.deepEqual(app.calls.map(call => call[0]), ['zzz', 'dsh-ui-plus']);
  assert.equal(app.calls[1][2].spec, spec);
});

test('GitHub 与索引独立比对，择高去重，网络故障可用索引，安装来源变化时拒绝旧结果', async () => {
  const sha = 'a'.repeat(40), commit = 'b'.repeat(40);
  const spec = `github:example/demo#${commit}`;
  const latest = { status: 'available', commit, version: '1.10.0', spec };
  for (const [version, result, expected] of [
    ['1.0.0', latest, '1.10.0'], ['1.9.0', latest, '1.10.0'], ['1.11.0', latest, '1.11.0'],
    ['1.9.0', null, '1.9.0'], ['1.9.0', { status: 'changed' }, null],
  ]) {
    const oldCommit = version === '1.0.0' ? sha : 'c'.repeat(40);
    const market = {
      listIndexes: async () => ok([{ url: 'example' }]),
      search: async () => ok({ entries: [{ name: 'demo', versions: [{ version, update: version !== '1.0.0',
        source: { type: 'git', commit: oldCommit }, compatibility: { compatible: true }, install: { spec: `github:example/demo#${oldCommit}` } }] }] }),
    };
    const app = setup({ bundles: [pkg('demo', { update: 'git', source: `github:example/demo#${sha}` })],
      market, answers: expected ? [1] : [], fetch: async () => {
        if (!result) throw new Error('network');
        return Response.json(result);
      } });
    await app.button.onclick();
    assert.deepEqual(app.calls.map(call => call[1]), expected ? [expected] : []);
    if (!expected) assert.match(app.dialogs[0], /安装来源或版本已变化/);
  }
});

test('GitHub 新版必须确认，取消不安装，同版本与不兼容状态单列', async () => {
  const commit = 'b'.repeat(40);
  const app = setup({
    bundles: ['available', 'current', 'incompatible', 'unstable'].map(name => pkg(name, { update: 'git', source: `github:example/${name}#${'a'.repeat(40)}` })),
    fetch: async (_, opts) => Response.json({ status: JSON.parse(opts.body).name, version: '2.0.0', commit, spec: `github:example/available#${commit}` }),
  });
  await app.button.onclick();
  assert.match(app.dialogs[0], /可批量更新 1 个/);
  assert.match(app.dialogs[0], /GitHub 无更高版本/);
  assert.match(app.dialogs[0], /与当前 DSH 或平台不兼容/);
  assert.match(app.dialogs[0], /预发布或已弃用/);
  assert.deepEqual(app.calls, []);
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
