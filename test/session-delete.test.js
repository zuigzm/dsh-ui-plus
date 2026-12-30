import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { apply } from '../index.js';

// 只使用内存中的模拟会话，禁止测试访问真实工作区和持久化目录。
function host() {
  const headers = [
    { id: 'root' }, { id: 'side', origin: 'side', parentSession: 'root' },
    { id: 'child', origin: 'subagent', parentSession: 'side' },
    { id: 'fork', origin: 'fork', parentSession: 'root' },
    { id: 'other' },
  ];
  let route;
  const calls = [];
  const cache = new Set(headers.map(h => h.id));
  const ctx = {
    connection: { fetch: { register(value) { route = value; } } },
    sessions: { list: () => [{ header: headers[1] }] },
    sessionPersistence: { capabilities: () => ({ delete: true }), list: async () => headers.map(header => ({ header })) },
    storageDomain: { get(name) {
      assert.equal(name, 'session_projcache');
      return { table(key) {
        assert.equal(key, 'sessions');
        return { deleteMany: async ids => ids.forEach(id => cache.delete(id)) };
      } };
    } },
    async waterfall(event, { sessionId }, next) {
      assert.equal(event, 'workspace/session-activity');
      return sessionId === ctx.active ? ['running'] : next();
    },
    workspaceRegistry: { async deleteSession(id) { calls.push(id); return ['root', 'side', 'child']; } },
  };
  apply({ inject: (deps, start) => { if (deps.includes('workspaceRegistry')) start(ctx); } });
  assert.deepEqual(route.methods, ['POST']);
  const post = async (body, type = 'application/json') => {
    const res = await route.fetch(new Request(`http://localhost${route.path}`, {
      method: 'POST', headers: { 'content-type': type }, body: JSON.stringify(body),
    }));
    return res.json();
  };
  const preview = () => post({ sessionId: 'root', action: 'preview' });
  const remove = confirmedIds => post({ sessionId: 'root', action: 'delete', confirmedIds });
  return { ctx, calls, cache, headers, post, preview, remove, path: route.path };
}

test('预览只包含根、子代理和侧边会话，确认后由宿主删除并清理对应缓存', async () => {
  const app = host();
  const { ids } = await app.preview();
  assert.deepEqual(ids, ['child', 'root', 'side']);
  assert.deepEqual(app.calls, []);
  assert.deepEqual(await app.remove(ids), { ok: true, count: 3 });
  assert.deepEqual(app.calls, ['root']);
  assert.deepEqual([...app.cache], ['fork', 'other']);
});

test('错误请求、未知会话、运行中任务和确认范围变化都不执行删除', async () => {
  const app = host();
  assert.equal((await app.post({ sessionId: 'root' })).error, 'invalid');
  assert.equal((await app.post({ sessionId: '../root', action: 'preview' })).error, 'invalid');
  assert.equal((await app.post({ sessionId: 'root', action: 'delete' }, 'text/plain')).error, 'invalid');
  assert.equal((await app.post({ sessionId: 'unknown', action: 'preview' })).error, 'missing');
  const { ids } = await app.preview();
  assert.equal((await app.remove()).error, 'changed');
  app.ctx.active = 'child';
  assert.equal((await app.remove(ids)).error, 'active');
  app.ctx.active = undefined;
  app.headers.push({ id: 'new', parentSession: 'root', origin: 'side' });
  assert.equal((await app.remove(ids)).error, 'changed');
  app.ctx.sessionPersistence.capabilities = () => ({ delete: false });
  assert.equal((await app.remove(ids)).error, 'unsupported');
  assert.deepEqual(app.calls, []);
  assert.equal(app.cache.size, 5);
});

test('重复提交、宿主拒绝和缓存清理失败分别处理', async () => {
  const app = host();
  const { ids } = await app.preview();
  app.ctx.workspaceRegistry.deleteSession = async () => { throw Object.assign(new Error(), { name: 'SessionAlreadyOwnedError' }); };
  assert.equal((await app.remove(ids)).error, 'active');
  assert.equal(app.cache.size, 5);
  app.ctx.storageDomain.get = () => { throw new Error('unavailable'); };
  app.ctx.workspaceRegistry.deleteSession = async () => ids;
  const results = await Promise.all([app.remove(ids), app.remove(ids)]);
  assert.deepEqual(results, [{ ok: true, count: 3, cacheWarning: true }, { ok: false, error: 'active' }]);
});

function client() {
  const app = host();
  const row = { displayTitle: '测试会话', sessionId: 'root' };
  const byId = { root: {}, child: {}, side: {} };
  let component, dispose, modal, refreshed = 0;
  const react = { createElement: (tag, props, ...children) => typeof tag === 'function' ? tag(props) : { tag, props, children } };
  const slots = { inject: (_, fn) => fn(), register({ name }, fn) {
    if (name === 'sidebar.workspaces.session.menu.item') component = fn;
  } };
  const sessions = { list: { getSnapshot: () => ({ byId }) }, refresh() { refreshed++; } };
  const ctx = { slots, sessions, effect(fn) { dispose = fn(); } };
  const window = { __ModuleLoader__: { load({ factory }) {
    factory(name => name === 'react' ? react : { MenuItemButton: 'menuitem' }).apply({
      slots, effect() {}, inject(deps, fn) { if (deps.includes('sessions')) fn(ctx); },
    });
  } } };
  const dataset = { dccSessionDelete: 'on' };
  const document = { documentElement: { dataset, getAttribute: () => 'zh-CN' }, body: { append() {} }, createElement() {
    const buttons = [{ focus() {} }, { hidden: true }];
    const body = {};
    modal = { buttons, body, setAttribute() {}, showModal() {}, close() {}, remove() { this.removed = true; },
      querySelectorAll: () => buttons, querySelector: () => body };
    return modal;
  } };
  const fetch = async (path, options) => {
    assert.equal(path, app.path);
    return Response.json(await app.post(JSON.parse(options.body)));
  };
  runInNewContext(readFileSync(new URL('../client.js', import.meta.url), 'utf8'), { window, document, fetch, queueMicrotask });
  return { app, dataset, byId, dispose, menu: props => component({ ...row, ...props }),
    async open() { component(row).props.onSelect(); await new Promise(resolve => setImmediate(resolve)); return modal; },
    get refreshed() { return refreshed; } };
}

test('删除菜单显示指定红色图标，当前会话、权限不足和取消均不会删除', async () => {
  const ui = client();
  const icon = ui.menu().props.icon;
  assert.equal(icon.props.viewBox, '0 0 1024 1024');
  assert.equal(icon.children[0].props.fill, '#F72B2B');
  assert.equal(ui.menu({ useSessionAccess: () => false }), null);
  ui.byId.root.retainedBy = { mainView: 1 };
  const blocked = await ui.open();
  assert.match(blocked.body.textContent, /切换到其他会话/);
  blocked.buttons[0].onclick();
  ui.byId.root.retainedBy = {};
  const modal = await ui.open();
  assert.match(modal.body.textContent, /测试会话.*2 个关联会话/);
  modal.oncancel({ preventDefault() {} });
  await modal.buttons[1].onclick();
  assert.deepEqual(ui.app.calls, []);
  ui.dataset.dccSessionDelete = 'off';
  assert.equal(ui.menu(), null);
});

test('确认前再次核对当前会话，成功只刷新一次，卸载清理弹窗', async () => {
  const ui = client();
  const first = await ui.open();
  ui.byId.side.retainedBy = { mainView: 1 };
  await first.buttons[1].onclick();
  assert.deepEqual(ui.app.calls, []);
  first.buttons[0].onclick();
  ui.byId.side.retainedBy = {};
  const modal = await ui.open();
  await Promise.all([modal.buttons[1].onclick(), modal.buttons[1].onclick()]);
  assert.deepEqual(ui.app.calls, ['root']);
  assert.equal(ui.refreshed, 1);
  assert.match(modal.body.textContent, /已删除/);
  ui.dispose();
  assert.equal(modal.removed, true);
});
