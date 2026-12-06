// 无 http 依赖的纯路由层：Node 服务端 / CloudBase 云函数共用
// 返回 {status, headers, body}（字符串）；SSE 路由返回特殊标记 {sse: true, ...} 由各端自行流式化
import fs from 'node:fs';
import path from 'node:path';
import { buildMessages, sceneFromChunk, MOCK_SCENE_TEXT } from './prompt.js';
import { hitsSensitive } from '../public/js/data.js';
import { makeUpstreamAccumulator, makeTextForwarder, authHeaders, ZHIHU_BASE } from '../worker/share.js';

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
};

export function json(obj, status = 200) {
  return { status, headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify(obj) };
}

function serveStatic(pathname) {
  let p = decodeURIComponent(pathname);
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
// 主引擎 = OpenAI 兼容接口（DeepSeek 等，env LLM_*）；无 LLM key 时回落知乎直答（env ZHIHU_ACCESS_SECRET）
export async function generateStory(ctx, emit, { secret, mock, model, llmKey, llmBase, llmModel }) {
  if (mock) {
    const scene = sceneFromChunk(MOCK_SCENE_TEXT);
    for (let i = 0; i < scene.text.length; i += 24) {
      emit(scene.text.slice(i, i + 24));
      await new Promise(r => setTimeout(r, 30));
    }
    return scene;
  }

  let upstream;
  if (llmKey) {
    // OpenAI 兼容主引擎（DeepSeek）：Bearer 鉴权 + JSON 模式保证输出合法 JSON
    upstream = await fetch(`${(llmBase || 'https://api.deepseek.com').replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${llmKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: llmModel || 'deepseek-chat',
        messages: buildMessages(ctx),
        stream: true,
        response_format: { type: 'json_object' },
      }),
    }).catch(() => null);
  } else if (secret) {
    // 回落：知乎直答（官方开放能力）
    upstream = await fetch(`${ZHIHU_BASE}/v1/chat/completions`, {
      method: 'POST',
      headers: authHeaders(secret, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ model: model || 'zhida-agent', messages: buildMessages(ctx), stream: true }),
    }).catch(() => null);
  } else {
    throw Object.assign(new Error('NO_SECRET'), { code: 'NO_SECRET' });
  }
  if (!upstream || !upstream.ok || !upstream.body) throw Object.assign(new Error('UPSTREAM'), { code: 'UPSTREAM' });

  const acc = makeUpstreamAccumulator();
  const fwd = makeTextForwarder(emit);
  const reader = upstream.body.getReader();
  const dec = new TextDecoder();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const delta = acc.push(dec.decode(value, { stream: true }));
    if (delta) fwd(delta);
  }
  const scene = sceneFromChunk(acc.full || '');
  if (hitsSensitive(scene.text)) throw Object.assign(new Error('SENSITIVE'), { code: 'SENSITIVE' });
  return scene;
}

export async function getHotlist(secret) {
  if (!secret) return { items: [] };
  try {
    const r = await fetch(`${ZHIHU_BASE}/api/v1/content/hot_list`, { headers: authHeaders(secret) });
    if (!r.ok) return { items: [] };
    const d = await r.json();
    const items = (d?.Data?.Items || d?.Items || []).map(i => ({
      title: i.Title, url: i.Url, summary: i.Summary || '',
    }));
    return { items };
  } catch {
    return { items: [] };
  }
}

// 路由入口：req = {method, pathname, bodyString}
export async function route(req, env = process.env) {
  // 网关剥前缀别名：/story ↔ /api/story、/hotlist ↔ /api/hotlist
  const pathname = req.pathname.replace(/^\/(story|hotlist)$/, '/api/$1');
  req = { ...req, pathname };
  if (req.method === 'GET' && req.pathname === '/favicon.ico') {
    return { status: 302, headers: { Location: '/assets/kanshan/kanshan-1.jpg' }, body: '' };
  }
  if (req.method === 'GET' && req.pathname === '/api/hotlist') {
    return json(await getHotlist(env.ZHIHU_ACCESS_SECRET));
  }
  if (req.method === 'POST' && req.pathname === '/api/story') {
    let ctx;
    try { ctx = JSON.parse(req.bodyString || '{}'); } catch { return json({ error: 'BAD_BODY' }, 400); }
    return { sse: true, ctx };
  }
  if (req.method === 'GET' || req.method === 'HEAD') return serveStatic(req.pathname);
  return json({ error: 'method' }, 405);
}
