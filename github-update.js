import { createRequire } from 'node:module';

const sha = /^[0-9a-f]{40}$/i;
const github = /^(?:github:|(?:git\+)?https:\/\/github\.com\/|git@github\.com:|(?:git\+)?ssh:\/\/git@github\.com\/)([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?(?:#(.*))?$/i;

// 来源只能取自宿主安装清单。保留 pnpm 的 path 参数，不把分支或标签当作固定提交。
function repository(source) {
  const match = github.exec(source || '');
  if (!match) return null;
  const [, owner, repo, fragment = ''] = match;
  const parts = fragment.split('&');
  const paths = parts.filter(part => part.startsWith('path:'));
  const refs = parts.filter(part => !part.startsWith('path:'));
  if (paths.length > 1 || refs.length > 1) return null;
  const dir = (paths[0]?.slice(5) || '').replace(/^\/+|\/+$/g, '');
  if ([owner, repo, ...(dir ? dir.split('/') : [])].some(s => !/^[\w.@-]+$/.test(s) || s === '.' || s === '..')) return null;
  return { slug: `${owner}/${repo}`, dir, pinned: sha.test(refs[0] || '') };
}

// 取自启动当前宿主的 DSH 发行包，避免使用 profile 中其他插件携带的旧版检查器。
function hostChecks() {
  const require = createRequire(process.argv[1]);
  const boot = require('@deepseek-ai/dsh-app-boot');
  const semver = createRequire(require.resolve('@deepseek-ai/dsh-app-boot'))('semver');
  return {
    valid: semver.valid, compare: semver.compare, prerelease: semver.prerelease,
    compatible(manifest) {
      if (boot.evaluatePluginCompatibility(manifest)) return false;
      try { boot.assertBundlePlatform(manifest.dsh.bundle.platforms, process.platform); }
      catch { return false; }
      return true;
    },
  };
}

async function readRemote(fetch, url, accept, prefixOnly = false) {
  const response = await fetch(url, {
    headers: { Accept: accept, 'User-Agent': 'dsh-ui-plus' },
    signal: AbortSignal.timeout(8000), credentials: 'omit', redirect: 'error', cache: 'no-store',
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`GitHub HTTP ${response.status}`);
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > 1024 * 1024) throw new Error('GitHub response too large');
    chunks.push(chunk);
    if (prefixOnly && size >= 128) break;
  }
  return Buffer.concat(chunks).toString('utf8').trim();
}

async function resolveHead(fetch, slug) {
  try {
    const text = await readRemote(fetch, `https://api.github.com/repos/${slug}/commits/HEAD`, 'application/vnd.github.sha');
    const commit = sha.test(text) ? text : JSON.parse(text).sha;
    if (typeof commit === 'string' && sha.test(commit)) return commit.toLowerCase();
  } catch { /* GitHub REST 限流时读取同一仓库的 Git 服务引用。 */ }
  const refs = await readRemote(fetch, `https://github.com/${slug}.git/info/refs?service=git-upload-pack`,
    'application/x-git-upload-pack-advertisement', true);
  const commit = /^(?:001e# service=git-upload-pack\n0000)?[0-9a-f]{4}([0-9a-f]{40}) HEAD(?:\0|\n|$)/i.exec(refs)?.[1];
  if (!commit || /^0+$/.test(commit)) throw new Error('GitHub HEAD unavailable');
  return commit.toLowerCase();
}

async function readManifest(fetch, { slug, dir }, commit) {
  const file = dir ? `${dir}/package.json` : 'package.json';
  try {
    return JSON.parse(await readRemote(fetch, `https://raw.githubusercontent.com/${slug}/${commit}/${file}`, '*/*'));
  } catch {
    return JSON.parse(await readRemote(fetch, `https://api.github.com/repos/${slug}/contents/${file}?ref=${commit}`,
      'application/vnd.github.raw+json'));
  }
}

export async function checkGitHub(pkg, fetch = globalThis.fetch, checks = hostChecks()) {
  const repo = repository(pkg.source);
  if (!repo) return { status: 'manual' };
  const commit = await resolveHead(fetch, repo.slug);
  const manifest = await readManifest(fetch, repo, commit);
  const version = manifest?.version;
  if (manifest?.name !== pkg.name || typeof version !== 'string' || !checks.valid(version)) return { status: 'invalid' };
  const patch = manifest.dsh?.bundle?.patch;
  const files = Array.isArray(patch) ? patch : [patch];
  if (!files.length || !files.every(file => typeof file === 'string' && file.trim())) return { status: 'invalid' };
  if (manifest.deprecated !== undefined || checks.prerelease(version)) return { status: 'unstable', version };
  const comparison = checks.compare(version, pkg.version);
  if (comparison <= 0) return { status: comparison === 0 ? 'current' : 'older', version };
  if (!repo.pinned || pkg.update !== 'git') return { status: 'manual', version };
  if (!checks.compatible(manifest)) return { status: 'incompatible', version };
  const spec = `github:${repo.slug}#${commit}${repo.dir ? `&path:/${repo.dir}` : ''}`;
  return { status: 'available', version, commit, spec };
}

export function installGitHubCheck(ctx) {
  ctx.inject(['connection', 'pluginManager'], scope => {
    const reply = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
    scope.connection.fetch.register({
      path: '/api/dsh-ui-plus/github-update', methods: ['POST'], requestBody: 'buffered',
      async fetch(request) {
        if (request.method !== 'POST' || !/^application\/json(?:;|$)/i.test(request.headers.get('content-type') || '')) {
          return reply({ status: 'invalid' }, 400);
        }
        const body = await request.json().catch(() => null);
        if (!body?.name || typeof body.name !== 'string' || body.name.length > 214) return reply({ status: 'invalid' }, 400);
        try {
          const bundles = await scope.pluginManager.listBundles({ names: [body.name] });
          const pkg = bundles.find(item => item.name === body.name);
          if (!pkg?.installed || pkg.availability !== 'profile' || pkg.official || pkg.optional || pkg.readOnlyReason ||
              !pkg.removable || !pkg.source || pkg.source !== body.source || pkg.version !== body.version) {
            return reply({ status: 'changed' }, 409);
          }
          return reply(await checkGitHub(pkg));
        } catch (error) {
          const message = /^GitHub (?:HTTP \d{3}|HEAD unavailable|response too large)$/.test(error.message) ? error.message : undefined;
          return reply({ status: 'failed', message }, 502);
        }
      },
    });
  });
}
