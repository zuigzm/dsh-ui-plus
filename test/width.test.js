import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8');

// 通过设置插槽操作实际的控件回调，每次读取都从持久化偏好重新渲染。
function settings(initial = {}) {
  let section;
  const root = {
    dataset: {}, getAttribute: () => 'zh-CN',
    style: {
      setProperty(key, value) { this[key] = value; },
      removeProperty(key) { delete this[key]; },
    },
  };
  const storage = new Map([['dsh-ui-plus:prefs:v1', JSON.stringify(initial)]]);
  const react = {
    createElement: (tag, props, ...children) => typeof tag === 'function'
      ? tag(props) : { tag, props, children },
    useState(init) {
      const value = typeof init === 'function' ? init() : init;
      return [value, (next) => { if (typeof next === 'function') next(value); }];
    },
    useRef(init) { return { current: init }; },
    useEffect() {},
  };
  const slots = {
    inject: (_, fn) => fn(),
    register: ({ name }, component) => { if (name === 'settings.section') section = component; },
  };
  const window = { setTimeout() {}, __ModuleLoader__: { load({ factory }) {
    factory(() => react).apply({ slots, effect() {}, inject() {} });
  } } };
  runInNewContext(source, {
    window, document: { documentElement: root },
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
  });
  function control(label) {
    const stack = [section()];
    while (stack.length) {
      const element = stack.pop();
      if (element?.props?.['aria-label'] === label) return element.props;
      if (element?.children) stack.push(...element.children);
    }
    assert.fail(`Missing control ${label}`);
  }
  return {
    root, control,
    move(label, value) { control(label).onChange({ target: { valueAsNumber: value } }); },
    toggle(label, checked) { control(label).onChange({ target: { checked } }); },
  };
}

test('首次拖动启用百分比模式，完整刻度限制在 60% 至 100%', () => {
  const { control, root, move } = settings();
  assert.equal(control('使用百分比宽度').checked, false);
  const { min, max, step } = control('正文宽度');
  assert.deepEqual([min, max, step], [0, 100, 1]);
  for (const [requested, expected] of [[0, 60], [59, 60], [74, 74], [101, 100]]) {
    move('输入框宽度', requested);
    assert.equal(root.dataset.dccPercentWidths, 'on');
    assert.equal(control('输入框宽度').value, expected);
    assert.equal(control('正文宽度').value, expected);
    assert.equal(root.style['--dcc-message-width'], `${expected}%`);
    assert.equal(root.style['--dcc-message-scale'], String(expected / 100));
    assert.equal(root.style['--dcc-input-scale'], String(expected / 100));
  }
});

test('关闭等宽后分别调整，重新联动保留独立值，退出百分比模式清理样式', () => {
  const { control, root, move, toggle } = settings();
  toggle('输入框与消息正文等宽', false);
  move('正文宽度', 95);
  move('输入框宽度', 68);
  assert.equal(root.style['--dcc-message-width'], '95%');
  assert.equal(root.style['--dcc-message-scale'], '0.95');
  assert.equal(root.style['--dcc-input-scale'], '0.68');
  toggle('输入框与消息正文等宽', true);
  assert.equal(control('输入框宽度').value, 95);
  toggle('输入框与消息正文等宽', false);
  assert.equal(control('输入框宽度').value, 68);
  toggle('使用百分比宽度', false);
  assert.equal(root.style['--dcc-message-width'], undefined);
  assert.equal(root.style['--dcc-message-scale'], undefined);
  assert.equal(root.style['--dcc-input-scale'], undefined);
  toggle('使用百分比宽度', true);
  assert.equal(root.style['--dcc-input-scale'], '0.68');
});

test('旧偏好保留原布局，异常的百分比按范围修正', () => {
  const { control } = settings({ matchComposerWidth: false, messageWidth: -2, composerWidth: 'bad' });
  assert.equal(control('使用百分比宽度').checked, false);
  assert.equal(control('正文宽度').value, 60);
  assert.equal(control('输入框宽度').value, 80);
});
