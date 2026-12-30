import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
const ready = (balance) => ({ ok: true, value: { status: 'ready', value: [{ currency: 'CNY', balance }] } });
const flush = () => new Promise((resolve) => setImmediate(resolve));

// 通过插件公开入口模拟 Cordis 注入与插槽订阅，不启动无关的 DOM 效果。
function setup(getBalance) {
  const window = new EventTarget();
  const document = new EventTarget();
  const dataset = { dccEnabled: 'on', dccBalance: 'on' };
  document.documentElement = { dataset, getAttribute: () => 'zh-CN' };
  const prefs = {};
  const timers = new Set();
  window.setTimeout = (fn, ms) => {
    assert.equal(ms, 40000);
    timers.add(fn);
    return fn;
  };
  window.clearTimeout = (fn) => timers.delete(fn);
  let plugin, subscribe, dispose;
  const components = {};
  const react = {
    createElement: (tag, props, ...children) => ({ tag, props, children }),
    useSyncExternalStore(fn, getSnapshot) { subscribe = fn; return getSnapshot(); },
  };
  window.__ModuleLoader__ = { load({ factory }) { plugin = factory(() => react); } };
  runInNewContext(source, { window, document, navigator: { language: 'zh-CN' },
    localStorage: { getItem: () => JSON.stringify(prefs) } });
  const slots = {
    inject: (_, fn) => fn(),
    register: ({ name }, component) => { components[name] = component; },
  };
  assert.deepEqual([...plugin.inject], ['slots']);
  plugin.apply({ slots, effect() {}, inject(deps, install) {
    if (getBalance && deps.includes('remote.account')) install({ slots, remote: { account: { getBalance } }, effect(fn) { dispose = fn(); } });
  } });
  const render = components['conversation.composer.dock'];
  render?.();
  return { dataset, prefs, components, render, subscribe, dispose, timers,
    change(key) { window.dispatchEvent(Object.assign(new Event('dcc-prefs-changed'), { detail: { key } })); },
    hide(hidden) { document.hidden = hidden; document.dispatchEvent(new Event('visibilitychange')); },
    async tick() {
      assert.equal(timers.size, 1);
      const [fn] = timers;
      timers.delete(fn);
      await fn();
    },
  };
}

test('没有账户服务时仍注册设置页', () => {
  const { components } = setup();
  assert.equal(typeof components['settings.section'], 'function');
  assert.equal(components['conversation.composer.dock'], undefined);
});

test('分屏共享轮询，修改精度和阈值不重复请求，关闭或隐藏时停止', async () => {
  let calls = 0;
  const app = setup(async () => { calls++; return ready('2.56'); });
  assert.equal(calls, 0);
  const first = app.subscribe(() => {});
  const second = app.subscribe(() => {});
  await flush();
  const amount = () => app.render().children.at(-1);
  assert.equal(amount().children[0], '¥2.56');
  assert.equal(amount().props['data-low'], true);
  app.prefs.balanceDecimals = 4;
  app.prefs.balanceThreshold = 2;
  app.change('balanceDecimals');
  assert.equal(amount().children[0], '¥2.5600');
  assert.equal(amount().props['data-low'], false);
  first();
  assert.equal(calls, 1);
  assert.equal(app.timers.size, 1);
  app.hide(true);
  assert.equal(app.timers.size, 0);
  app.dataset.dccBalance = 'off';
  app.hide(false);
  assert.equal(calls, 1);
  app.dataset.dccBalance = 'on';
  app.change('showBalance');
  await flush();
  assert.equal(calls, 2);
  second();
  assert.equal(app.timers.size, 0);
  app.dispose();
});

test('查询失败或空金额时清除上次结果，成功后恢复', async () => {
  const values = [ready('1'), null, ready('0'), ready('  '), { ok: false }];
  const app = setup(async () => {
    const result = values.shift();
    if (result === null) throw new Error('offline');
    return result;
  });
  app.subscribe(() => {});
  await flush();
  assert.ok(app.render());
  await app.tick();
  assert.equal(app.render(), null);
  await app.tick();
  assert.equal(app.render().children.at(-1).children[0], '¥0.00');
  await app.tick();
  assert.equal(app.render(), null);
  await app.tick();
  assert.equal(app.render(), null);
  app.dispose();
});

test('总开关和卸载使在途响应失效，不重启定时器', async () => {
  const pending = [];
  const app = setup(() => new Promise((resolve) => pending.push(resolve)));
  app.dataset.dccEnabled = 'off';
  app.subscribe(() => {});
  assert.equal(pending.length, 0);
  for (const state of ['on', 'off', 'on']) {
    app.dataset.dccEnabled = state;
    app.change('enabled');
  }
  pending[0](ready('99'));
  await flush();
  assert.equal(app.render(), null);
  app.dispose();
  pending[1](ready('20'));
  await flush();
  assert.equal(app.render(), null);
  assert.equal(app.timers.size, 0);
});
