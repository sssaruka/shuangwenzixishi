// 无 http 依赖的纯路由层：Node 服务端 / CloudBase 云函数共用
// 返回 {status, headers, body}（字符串）；SSE 路由返回特殊标记 {sse: true, ...} 由各端自行流式化
import fs from 'node:fs';
import path from 'node:path';
import { buildMessages, sceneFromChunk, MOCK_SCENE_TEXT } from './prompt.js';
import { hitsSensitive, SENSITIVE_WORDS } from '../public/js/data.js';
import { makeUpstreamAccumulator, makeTextForwarder, makeSensitiveGate, makeRateLimiter, authHeaders, ZHIHU_BASE } from '../worker/share.js';

// 本地 Node 从仓库根运行；CloudBase 云函数从函数根运行（public/ 打包在函数根）
const PUBLIC = path.join(process.cwd(), 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.wav': 'audio/wav',
};

export function json(obj, status = 200) {
  return { status, headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify(obj) };
}

function serveStatic(pathname) {
  let p;
  try { p = decodeURIComponent(pathname); } catch { return json({ error: 'bad path' }, 400); }
  if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC)) return json({ error: 'forbidden' }, 403);
  try {
    const data = fs.readFileSync(file);
    return {
      status: 200,
      headers: { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' },
      body: data,
    };
  } catch {
    return json({ error: 'not found' }, 404);
  }
}

// 剧情生成核心：emit(t) 推增量文本；返回最终 {scene} 或抛错
// 各端负责把 emit 的内容按自己的能力（SSE / 缓冲）送达客户端
export async function generateStory(ctx, emit, { secret, mock, model }) {
  if (mock) {
    const scene = sceneFromChunk(MOCK_SCENE_TEXT);
    for (let i = 0; i < scene.text.length; i += 24) {
      emit(scene.text.slice(i, i + 24));
      await new Promise(r => setTimeout(r, 30));
    }
    return scene;
  }
  if (!secret) throw Object.assign(new Error('NO_SECRET'), { code: 'NO_SECRET' });

  const upstream = await fetch(`${ZHIHU_BASE}/v1/chat/completions`, {
    method: 'POST',
    headers: authHeaders(secret, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ model: model || 'zhida-agent', messages: buildMessages(ctx), stream: true }),
  }).catch(() => null);
  if (!upstream || !upstream.body) throw Object.assign(new Error('UPSTREAM'), { code: 'UPSTREAM' });
  if (upstream.status === 429) throw Object.assign(new Error('QUOTA'), { code: 'QUOTA' }); // 直答额度耗尽，区别于一般上游故障
  if (!upstream.ok) throw Object.assign(new Error('UPSTREAM'), { code: 'UPSTREAM' });

  // 敏感词前置闸门：滑窗检测，命中即断流，词本身不再上屏（下方终检兜底保留）
  const gate = makeSensitiveGate(emit, SENSITIVE_WORDS);
  const acc = makeUpstreamAccumulator();
  const fwd = makeTextForwarder(t => gate.push(t));
  const reader = upstream.body.getReader();
  const dec = new TextDecoder();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const delta = acc.push(dec.decode(value, { stream: true }));
    if (delta) {
      fwd(delta);
      if (gate.hit) {
        try { await reader.cancel(); } catch { /* 上游已结束 */ }
        throw Object.assign(new Error('SENSITIVE'), { code: 'SENSITIVE' });
      }
    }
  }
  gate.flush();
  if (gate.hit) throw Object.assign(new Error('SENSITIVE'), { code: 'SENSITIVE' });
  const scene = sceneFromChunk(acc.full || '');
  if (hitsSensitive(scene.text)) throw Object.assign(new Error('SENSITIVE'), { code: 'SENSITIVE' });
  return scene;
}

// 热榜模块级缓存 1 小时（额度 100 次/天；与 worker/index.js 同策略）。
// 空结果不进缓存（防鉴权失败被缓存住）；按 secret 隔离（换密钥不吃旧账号的缓存）
let hotCache = { at: 0, secret: null, items: [] };
export async function getHotlist(secret) {
  if (!secret) return { items: [] };
  if (secret === hotCache.secret && Date.now() - hotCache.at < 3600_000 && hotCache.items.length) {
    return { items: hotCache.items };
  }
  try {
    const r = await fetch(`${ZHIHU_BASE}/api/v1/content/hot_list`, { headers: authHeaders(secret) });
    if (!r.ok) return { items: [] };
    const d = await r.json();
    const items = (d?.Data?.Items || d?.Items || []).map(i => ({
      title: i.Title, url: i.Url, summary: i.Summary || '',
    }));
    if (items.length) hotCache = { at: Date.now(), secret, items };
    return { items };
  } catch {
    return { items: [] };
  }
}

// 路由入口：req = {method, pathname, bodyString, client?}（client 为可选的客户端标识，用于限流分桶）
let allowStory = null; // 延迟初始化，读 env 中的限流配置
export async function route(req, env = process.env) {
  // 网关剥前缀别名：/story ↔ /api/story、/hotlist ↔ /api/hotlist
  const pathname = req.pathname.replace(/^\/(story|hotlist)$/, '/api/$1');
  req = { ...req, pathname };
  if (req.method === 'GET' && req.pathname === '/favicon.ico') {
    return { status: 302, headers: { Location: '/assets/kanshan/kanshan-1.jpg' }, body: '' };
  }
  if (req.method === 'GET' && req.pathname === '/api/dev') {
    // dev 模式总开关（?dev=1 需服务端 ALLOW_DEV_UI=1 才生效，默认关，防生产后门）
    return json({ allowed: env.ALLOW_DEV_UI === '1' });
  }
  if (req.method === 'GET' && req.pathname === '/api/hotlist') {
    return json(await getHotlist(env.ZHIHU_ACCESS_SECRET));
  }
  if (req.method === 'POST' && req.pathname === '/api/story') {
    // 限流（Issue #3）：非 mock 模式按客户端滑动窗口放行，防脚本刷爆直答额度；
    // 云函数端无稳定客户端标识时退化为全局桶。超限 429 JSON，客户端走既有兜底剧情。
    if (env.ZHIHU_MOCK !== '1') {
      allowStory ||= makeRateLimiter({ windowMs: 60_000, max: Number(env.STORY_RATE_PER_MIN) || 10 });
      if (!allowStory(req.client || '_')) return json({ error: 'RATE_LIMIT' }, 429);
    }
    let ctx;
    try { ctx = JSON.parse(req.bodyString || '{}'); } catch { return json({ error: 'BAD_BODY' }, 400); }
    return { sse: true, ctx };
  }
  if (req.method === 'GET' || req.method === 'HEAD') return serveStatic(req.pathname);
  return json({ error: 'method' }, 405);
}
