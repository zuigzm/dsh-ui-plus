import { installWindowMemory } from './window-memory/host.js';
import { installGitHubCheck } from './github-update.js';
import { installExecutionHost } from './execution-host.js';

// 与独立版 @local/dsh-session-delete 使用不同的路由，避免重复注册。
const PATH = '/api/dsh-ui-plus/session-delete';
const validId = id => typeof id === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(id);
const reply = (status, data) => Response.json({ ok: status === 200, ...data }, {
  status, headers: { 'cache-control': 'no-store' },
});

// 与 WorkspaceRegistry.deleteSession 的删除范围一致。普通分叉和回退会话独立保留。
async function deletionSet(ctx, sessionId) {
  const headers = (await ctx.sessionPersistence.list()).map(row => row.header);
  headers.push(...ctx.sessions.list().map(session => session.header));
  const children = new Map();
  let known = false;
  for (const header of headers) {
    if (header.id === sessionId) known = true;
    if (!header.parentSession || !['subagent', 'side'].includes(header.origin)) continue;
    if (!children.has(header.parentSession)) children.set(header.parentSession, []);
    children.get(header.parentSession).push(header.id);
  }
  if (!known) return [];
  const ids = new Set([sessionId]);
  for (const id of ids) {
    for (const child of children.get(id) || []) ids.add(child);
  }
  return [...ids].sort();
}

const errors = new Map([
  ['WorkspaceUnknownSessionError', [404, 'missing']],
  ['WorkspaceSessionDeleteOriginError', [409, 'subagent']],
  ['WorkspaceSessionDeleteUnsupportedError', [501, 'unsupported']],
  ['WorkspaceSessionReleaseTimeoutError', [409, 'active']],
  ['WorkspaceActiveSessionError', [409, 'active']],
  ['SessionAlreadyOwnedError', [409, 'active']],
  ['WorkspaceSessionDeleteFailedError', [500, 'partial']],
]);

async function handleDelete(ctx, request, inFlight) {
  if (request.method !== 'POST' || !/^application\/json(?:;|$)/i.test(request.headers.get('content-type') || '')) {
    return reply(400, { error: 'invalid' });
  }
  const body = await request.json().catch(() => null);
  const id = body?.sessionId;
  if (!validId(id) || !['preview', 'delete'].includes(body.action)) return reply(400, { error: 'invalid' });
  if (inFlight.has(id)) return reply(409, { error: 'active' });
  inFlight.add(id);
  try {
    if (typeof ctx.workspaceRegistry.deleteSession !== 'function' || !ctx.sessionPersistence.capabilities?.().delete) {
      return reply(501, { error: 'unsupported' });
    }
    const ids = await deletionSet(ctx, id);
    if (!ids.length) return reply(404, { error: 'missing' });
    for (const sessionId of ids) {
      const activity = await ctx.waterfall('workspace/session-activity', { sessionId }, async () => []);
      if (activity.length) return reply(409, { error: 'active' });
    }
    if (body.action === 'preview') return reply(200, { ids });
    if (!Array.isArray(body.confirmedIds) || body.confirmedIds.length !== ids.length ||
        ids.some((value, i) => value !== body.confirmedIds[i])) return reply(409, { error: 'changed' });
    // 由宿主获取写锁、删除持久化历史并同步工作区、置顶及归档记录。
    const deleted = await ctx.workspaceRegistry.deleteSession(id);
    if (!Array.isArray(deleted) || !deleted.includes(id)) return reply(500, { error: 'partial' });
    try {
      const cache = ctx.storageDomain.get('session_projcache')?.table('sessions');
      if (cache) await cache.deleteMany(deleted);
    } catch (error) {
      ctx.logger?.warn?.('dsh-ui-plus: projection cache cleanup failed', error);
      return reply(200, { count: deleted.length, cacheWarning: true });
    }
    return reply(200, { count: deleted.length });
  } catch (error) {
    const [status, code] = errors.get(error?.name) || [500, 'failed'];
    if (status === 500) ctx.logger?.warn?.('dsh-ui-plus: session deletion failed', error);
    return reply(status, { error: code });
  } finally {
    inFlight.delete(id);
  }
}

export function apply(ctx) {
  installWindowMemory(ctx);
  installGitHubCheck(ctx);
  installExecutionHost(ctx);
  ctx.inject(['connection', 'workspaceRegistry', 'sessionPersistence', 'sessions', 'storageDomain'], scope => {
    const inFlight = new Set();
    // DSH 的精确 /api 路由仅向已认证的所有者开放，注册随作用域一起释放。
    scope.connection.fetch.register({
      path: PATH, methods: ['POST'], requestBody: 'buffered',
      fetch: request => handleDelete(scope, request, inFlight),
    });
  });
}
