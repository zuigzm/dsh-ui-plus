import assert from 'node:assert/strict';
import test from 'node:test';
import { checkGitHub, installGitHubCheck } from '../github-update.js';

const hash = 'a'.repeat(40);
const commit = 'b'.repeat(40);
const pkg = { name: 'demo', version: '1.0.0', source: `github:example/demo#${hash}`, update: 'git' };
const manifest = { name: 'demo', version: '1.1.0', dsh: { bundle: { patch: './cordis.patch.yml' } } };
const checks = {
  valid: v => /^\d+\.\d+\.\d+/.test(v), compare: (a, b) => a.localeCompare(b, 'en', { numeric: true }),
  prerelease: v => v.includes('-'), compatible: m => !m.engines?.dsh && !m.dsh.bundle.platforms,
};

test('GitHub API 限流时通过 Git HEAD 固定提交，在原安装子目录读取清单', async () => {
  const urls = [];
  const target = await checkGitHub({ ...pkg, source: `git+https://github.com/example/demo.git#path:/packages/demo&${hash}` }, async (url, opts) => {
    urls.push(url);
    assert.equal(opts.credentials, 'omit');
    assert.equal(opts.redirect, 'error');
    if (url.includes('commits/HEAD')) return new Response('rate limit', { status: 403 });
    if (url.includes('info/refs')) return new Response(`001e# service=git-upload-pack\n00000159${commit} HEAD\0multi_ack`);
    return Response.json(manifest);
  }, checks);
  assert.deepEqual(urls, ['https://api.github.com/repos/example/demo/commits/HEAD',
    'https://github.com/example/demo.git/info/refs?service=git-upload-pack',
    `https://raw.githubusercontent.com/example/demo/${commit}/packages/demo/package.json`]);
  assert.deepEqual(target, { status: 'available', version: '1.1.0', commit, spec: `github:example/demo#${commit}&path:/packages/demo` });
});

test('原始文件不可读时从 contents 接口读取同一提交，避免分支变化', async () => {
  const urls = [];
  const target = await checkGitHub(pkg, async url => {
    urls.push(url);
    if (url.includes('commits/HEAD')) return Response.json({ sha: commit });
    if (url.includes('raw.githubusercontent')) throw new Error('timeout');
    return Response.json(manifest);
  }, checks);
  assert.equal(target.spec, `github:example/demo#${commit}`);
  assert.equal(urls[2], `https://api.github.com/repos/example/demo/contents/package.json?ref=${commit}`);
});

test('不接收包名不符、无插件声明、预发布、降级、同版或不兼容版本', async () => {
  for (const [patch, expected] of [
    [{ name: 'replacement' }, 'invalid'], [{ version: 'invalid' }, 'invalid'], [{ dsh: {} }, 'invalid'],
    [{ version: '1.1.0-beta.1' }, 'unstable'], [{ deprecated: 'outdated' }, 'unstable'],
    [{ version: '1.0.0' }, 'current'], [{ version: '0.9.9' }, 'older'],
    [{ engines: { dsh: '>=9.0.0' } }, 'incompatible'],
    [{ dsh: { bundle: { patch: ['a.yml'], platforms: ['other'] } } }, 'incompatible'],
  ]) {
    const target = await checkGitHub(pkg, async url => url.includes('commits/HEAD') ? new Response(commit) : Response.json({ ...manifest, ...patch }), checks);
    assert.equal(target.status, expected);
    assert.equal(target.spec, undefined);
  }
});

test('未固定提交、异常目录和无效 Git 引用不会产生安装目标', async () => {
  const get = async url => url.includes('commits/HEAD') ? new Response(commit) : Response.json(manifest);
  const manual = await checkGitHub({ ...pkg, source: 'github:example/demo#main' }, get, checks);
  assert.equal(manual.status, 'manual');
  for (const source of [`github:example/demo#${hash}&path:/../other`, `https://github.com.example.org/demo/demo#${hash}`, `github:example/demo#${hash}&path:/a&path:/b`]) {
    const target = await checkGitHub({ ...pkg, source }, () => assert.fail('Unexpected request'), checks);
    assert.equal(target.status, 'manual');
  }
  await assert.rejects(checkGitHub(pkg, async () => new Response('not a commit'), checks), /HEAD unavailable/);
});

test('宿主仅核验当前配置中同名同来源同版本的非内置插件', async () => {
  let route;
  const installed = { ...pkg, installed: true, removable: true, availability: 'profile' };
  installGitHubCheck({ inject: (_, apply) => apply({
    pluginManager: { listBundles: async () => [installed] }, connection: { fetch: { register(value) { route = value; } } },
  }) });
  assert.equal(route.path, '/api/dsh-ui-plus/github-update');
  for (const body of [{ ...pkg, name: 'other' }, { ...pkg, source: 'github:other/demo' }, { ...pkg, version: '1.0.1' }]) {
    const response = await route.fetch(new Request('http://localhost' + route.path, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    }));
    assert.equal(response.status, 409);
    assert.equal((await response.json()).status, 'changed');
  }
});
